"""MakeHuman 由来の CC0 データ(ara3d-data)から、服を着た人物を Blender に組み立てる。

単位: MakeHuman は 1 = 10cm・Y が上・Z が手前。Blender には 1 = 1m・Z が上・-Y が手前で渡す。
"""
import gzip, json, math, os, struct
import numpy as np
import bpy

from paths import ASSETS

BODY_VERTS = 13380  # これより後ろは服の当てはめに使う補助形状と関節の目印


def asset(*p):
    return os.path.join(ASSETS, *p)


def read_pack(path):
    """ara3d-data の .pack(見出しの JSON + 型付き配列)を読む"""
    raw = open(path, "rb").read()
    if raw[:2] == b"\x1f\x8b":
        raw = gzip.decompress(raw)
    magic, size = struct.unpack("<II", raw[:8])
    assert magic == 827344973, path
    head, body = json.loads(raw[8:8 + size]), raw[8 + size:]
    dtype = dict(Float32Array=np.float32, Uint32Array=np.uint32, Uint16Array=np.uint16, Int16Array=np.int16, Uint8Array=np.uint8)
    return head["meta"], {a["name"]: np.frombuffer(body, dtype[a["type"]], a["length"], a["offset"]).copy() for a in head["arrays"]}


class _Data:
    def __init__(self):
        self.meta, a = read_pack(asset("base.pack"))
        self.P = a["positions"].reshape(-1, 3).astype(np.float64)
        self.F = a["faceVerts"].reshape(-1, 4).astype(np.int64)
        self.FUV = a["faceUVs"].reshape(-1, 4).astype(np.int64)
        self.UV = a["uvs"].reshape(-1, 2)
        nb = len(self.meta["bones"])
        W = np.zeros((len(self.P), nb), np.float32)
        off = a["wOff"]
        vi = np.repeat(np.arange(len(self.P)), np.diff(off))
        W[vi, a["wBone"]] += a["wVal"]
        self.W = W
        self.bone_index = {b["name"]: i for i, b in enumerate(self.meta["bones"])}
        self.tmeta, self.ta = read_pack(asset("targets.pack"))

    def target(self, name):
        start, n, scale = self.tmeta["targets"][name]
        s = slice(start, start + n)
        out = []
        for ax in "xyz":
            d = self.ta[ax + "lo"][s].astype(np.uint32) | (self.ta[ax + "hi"][s].astype(np.uint32) << 8)
            out.append((np.cumsum(d) & 65535).astype(np.uint16).astype(np.int16).astype(np.float64) * scale)
        return np.cumsum(self.ta["idx"][s].astype(np.int64)), np.stack(out, 1)


_data = None


def data():
    global _data
    if _data is None:
        _data = _Data()
    return _data


def _tri(v):
    return {"min": max(0.0, 1 - 2 * v), "average": 1 - abs(2 * v - 1), "max": max(0.0, 2 * v - 1)}


def macro_weights(gender, age, muscle=0.5, weight=0.5, height=0.5, proportion=0.7, race="asian", race_mix=None):
    """gender: 0=女 1=男。age: 歳。ほかは 0..1。MakeHuman のマクロ指定と同じ組み合わせ方。"""
    g = {"male": gender, "female": 1 - gender}
    old = max(0.0, (age - 25) / 65)
    ag = {"young": 1 - old, "old": old}
    mu, we, he = _tri(muscle), _tri(weight), _tri(height)
    races = race_mix or {race: 1.0}
    pr = {"ideal": max(0.0, 2 * proportion - 1), "uncommon": max(0.0, 1 - 2 * proportion)}
    out = {}
    for gk, gv in g.items():
        for ak, av in ag.items():
            for rk, rv in races.items():
                out[f"macrodetails/{rk}-{gk}-{ak}"] = gv * av * rv
            for mk, mv in mu.items():
                for wk, wv in we.items():
                    b = gv * av * mv * wv
                    key = f"{gk}-{ak}-{mk}muscle-{wk}weight"
                    out[f"macrodetails/universal-{key}"] = b
                    for hk in ("min", "max"):
                        out[f"macrodetails/height/{key}-{hk}height"] = b * he[hk]
                    for pk, pv in pr.items():
                        out[f"macrodetails/proportions/{key}-{pk}proportions"] = b * pv
    return {k: v for k, v in out.items() if v > 1e-6}


def expand(targets):
    """'eyes/*-eye-scale-incr' のように * を書くと左右両方(l- / r-)に当てる。"""
    out = {}
    for k, v in (targets or {}).items():
        if "*-" in k:
            out[k.replace("*-", "l-")] = v
            out[k.replace("*-", "r-")] = v
        else:
            out[k] = v
    return out


def rot(axis, deg):
    x, y, z = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[axis]
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s],
                     [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
                     [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


class Human:
    """形(モーフ) → ポーズ → Blender メッシュ。"""

    def __init__(self, macro, targets=None, expression=None, pose=None):
        d = data()
        self.d = d
        V = d.P.copy()
        allt = dict(macro_weights(**macro))
        for src in (expand(targets), {f"expression/units/asian/{k}": v for k, v in (expression or {}).items()}):
            for k, v in src.items():
                allt[k] = allt.get(k, 0) + v
        for k, w in allt.items():
            if k not in d.tmeta["targets"]:
                raise KeyError(k)
            idx, dv = d.target(k)
            V[idx] += dv * w
        self.rest = V
        self.M = self._bones(pose or {})
        self.V = self._skin(V, d.W)

    def joint(self, name, end="head", posed=False):
        b = self.d.meta["bones"][self.d.bone_index[name]]
        v = self.V if posed else self.rest
        return v[self.d.meta["joints"][b[end]]].mean(0)

    def _bones(self, pose):
        d = self.d
        bones = d.meta["bones"]
        M = [None] * len(bones)

        def solve(i):
            if M[i] is not None:
                return M[i]
            b = bones[i]
            parent = solve(d.bone_index[b["parent"]]) if b.get("parent") in d.bone_index else np.eye(4)
            R = np.eye(3)
            for axis, deg in pose.get(b["name"], []):
                R = rot(axis, deg) @ R
            h = self.rest[d.meta["joints"][b["head"]]].mean(0)
            L = np.eye(4)
            L[:3, :3] = R
            L[:3, 3] = h - R @ h
            M[i] = parent @ L
            return M[i]

        for i in range(len(bones)):
            solve(i)
        return np.stack(M)

    def _skin(self, V, W):
        s = W.sum(1, keepdims=True)
        W = np.where(s > 1e-6, W / np.maximum(s, 1e-6), 0)
        bare = (s[:, 0] <= 1e-6)
        T = np.einsum("vb,bij->vij", W, self.M)
        out = np.einsum("vij,vj->vi", T[:, :3, :3], V) + T[:, :3, 3]
        out[bare] = V[bare]
        return out

    def proxy(self, file):
        """服・髪・目など。素体の3頂点からの重み付き位置 + ずれ で定義されている。"""
        m, a = read_pack(asset("proxies", file + ".pack"))
        ref = a["refs"].reshape(-1, 3).astype(np.int64)
        w = a["weights"].reshape(-1, 3).astype(np.float64)
        off = a["offsets"].reshape(-1, 3).astype(np.float64).copy()
        for ax, sc in enumerate(m.get("scale") or []):
            if sc:
                i, j, base = sc
                off[:, ax] *= abs(self.rest[int(i), ax] - self.rest[int(j), ax]) / base
        V = np.einsum("vk,vkj->vj", w, self.rest[ref]) + off
        W = np.einsum("vk,vkb->vb", np.clip(w, 0, None).astype(np.float32), self.d.W[ref])
        V = self._skin(V, W)
        sizes = a["faceSizes"].astype(np.int64)
        st = np.concatenate([[0], np.cumsum(sizes)])
        faces = [a["faceVerts"][st[i]:st[i + 1]].tolist() for i in range(len(sizes))]
        fuv = [a["faceUVs"][st[i]:st[i + 1]].tolist() for i in range(len(sizes))]
        return m, V, faces, fuv, a["uvs"].reshape(-1, 2), a["deleteVerts"].astype(np.int64)


# ---------- Blender へ渡す ----------
def to_blender(V):
    """MH(dm, Y上, Z手前) → Blender(m, Z上, -Y手前)"""
    return np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) * 0.1


def mesh_object(name, V, faces, fuv=None, uvs=None, material=None, subdiv=0, smooth=True, collection=None):
    me = bpy.data.meshes.new(name)
    used = np.unique(np.concatenate([np.asarray(f) for f in faces]))
    remap = -np.ones(len(V), np.int64)
    remap[used] = np.arange(len(used))
    me.from_pydata(V[used].tolist(), [], [[int(remap[i]) for i in f] for f in faces])
    if fuv is not None:
        layer = me.uv_layers.new(name="UV")
        flat = np.concatenate([np.asarray(f) for f in fuv])
        layer.data.foreach_set("uv", uvs[flat].astype(np.float32).ravel())
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    me.update()
    ob = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(ob)
    if material:
        me.materials.append(material)
    if subdiv:
        mod = ob.modifiers.new("sub", "SUBSURF")
        mod.levels = mod.render_levels = subdiv
    return ob
