"""服。CC0 の服メッシュを素体に合わせ、腕を下ろす動きで布を落として、しわを作る。

襟ぐり(Vネック・前開き)は面を曲線で切り抜き、縁にリブを巻く。
座標は Blender(m, Z上, -Y手前)。
"""
import math
import numpy as np
import bpy
from human import mesh_object, to_blender, data, BODY_VERTS


def components(faces, n):
    """つながった部品ごとの番号"""
    p = np.arange(n)

    def find(a):
        while p[a] != a:
            p[a] = p[p[a]]
            a = p[a]
        return a
    for f in faces:
        r = find(f[0])
        for v in f[1:]:
            q = find(v)
            if q != r:
                p[q] = r
    return np.array([find(i) for i in range(n)])


class Mesh:
    """頂点・面・UV をまとめて持つ。"""

    def __init__(self, V, F, FU=None, UV=None):
        self.V, self.F, self.FU, self.UV = np.asarray(V, float), [list(map(int, f)) for f in F], FU, UV

    def keep(self, mask):
        ids = [i for i, f in enumerate(self.F) if all(mask[v] for v in f)]
        return self.take(ids)

    def take(self, ids):
        F = [self.F[i] for i in ids]
        used = np.unique(np.concatenate([np.asarray(f) for f in F]))
        re = -np.ones(len(self.V), int)
        re[used] = np.arange(len(used))
        return Mesh(self.V[used], [[int(re[v]) for v in f] for f in F], [self.FU[i] for i in ids] if self.FU is not None else None, self.UV)

    def object(self, name, material=None, subdiv=0):
        return mesh_object(name, self.V, self.F, self.FU, self.UV, material, subdiv)

    def normals(self):
        N = np.zeros_like(self.V)
        for f in self.F:
            p = self.V[f]
            n = np.cross(p[1] - p[0], p[2] - p[0]) if len(f) == 3 else np.cross(p[2] - p[0], p[3] - p[1])
            N[f] += n
        return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

    def inflate(self, d):
        return Mesh(self.V + self.normals() * (d if np.ndim(d) == 0 else np.asarray(d)[:, None]), self.F, self.FU, self.UV)


def evaluated_mesh(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = ob.evaluated_get(dg).to_mesh()
    V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", V)
    F, FU, UV = [], None, None
    for p in me.polygons:
        F.append(list(p.vertices))
    if me.uv_layers:
        uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uv)
        UV = uv.reshape(-1, 2)
        FU = [list(p.loop_indices) for p in me.polygons]
    return Mesh(V.reshape(-1, 3), F, FU, UV)


def subdivide(m, level):
    ob = m.object("tmp", subdiv=level)
    ob.modifiers[0].levels = level
    out = evaluated_mesh(ob)
    bpy.data.objects.remove(ob, do_unlink=True)
    return out


def outfit(hu, file, top=True):
    """服の上半身だけを取り出す。戻り値は (Mesh, 隠れる素体の頂点)"""
    _, V, F, FU, UV, dele = hu.proxy(file)
    comp = components(F, len(V))
    m = Mesh(to_blender(V), F, FU, UV)
    if top:
        neck = to_blender(hu.joint("neck01", posed=True)[None])[0][2]
        good = {c for c in np.unique(comp) if m.V[comp == c][:, 2].max() > neck - 0.22}
        m = m.keep(np.array([c in good for c in comp]))
    return m, dele


# ---------- 布シミュレーション ----------
def drape(make_human, poses, file, rest_frames=26, move_frames=22, subdiv=1, loose=0.05, bend=0.6, stiff=12, mass=0.2, inflate=0.002, pin_neck=0.012, mutate=None, quality=7, log=None):
    """腕を上げた姿勢(poses[0])で服を着せ、poses[-1] まで動かして、落ち着いた形を返す。"""
    hs = [make_human(p) for p in poses]
    h0 = hs[0]
    m, dele = outfit(h0, file)
    if mutate:
        m = mutate(m, h0)
    eye = to_blender(h0.joint("eye.L", posed=True)[None])[0]
    elbow = abs(to_blender(h0.joint("lowerarm01.L", posed=True)[None])[0][0])
    m = m.keep((m.V[:, 2] > eye[2] - 0.56) & (np.abs(m.V[:, 0]) < elbow + 0.07))
    m = subdivide(m, subdiv).inflate(inflate)
    sc = bpy.context.scene
    sc.render.fps = 24
    # 体(当たり判定)。頭から上と腰から下は要らない
    d = data()
    V0 = to_blender(h0.V)
    lo, hi = m.V[:, 2].min() - 0.12, m.V[:, 2].max() + 0.05
    keep = [i for i, f in enumerate(d.F) if f.max() < BODY_VERTS and V0[f][:, 2].min() > lo and V0[f][:, 2].max() < hi]
    used = np.unique(d.F[keep])
    body = mesh_object("col", V0, d.F[keep])
    body.shape_key_add(name="Basis")
    steps = len(hs)
    frames = [1 + round(i * move_frames / (steps - 1)) for i in range(steps)]
    for i, h in enumerate(hs[1:], 1):
        k = body.shape_key_add(name=f"p{i}", from_mix=False)
        k.data.foreach_set("co", to_blender(h.V)[used].astype(np.float32).ravel())
        for j, fr in enumerate(frames):
            k.value = 1.0 if j == i else 0.0
            k.keyframe_insert("value", frame=fr)
    if body.data.shape_keys.animation_data:
        for fc in _fcurves(body.data.shape_keys.animation_data.action):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"
    body.modifiers.new("col", "COLLISION")
    body.collision.thickness_outer = 0.002
    body.collision.cloth_friction = 12
    ob = m.object("cloth")
    # 首まわりは留めておく(ずり落ち防止)
    top = boundary_loops(m.F)
    vg = ob.vertex_groups.new(name="pin")
    if pin_neck and top:
        loop = max(top, key=lambda l: m.V[l][:, 2].mean())
        P = m.V[loop]
        dist = np.min(np.linalg.norm(m.V[:, None] - P[None, ::3], axis=2), axis=1)
        w = np.clip(1 - dist / (pin_neck * 3), 0, 1)
        for i in np.nonzero(w > 0)[0]:
            vg.add([int(i)], float(w[i]), "REPLACE")
    mod = ob.modifiers.new("cloth", "CLOTH")
    s, c = mod.settings, mod.collision_settings
    s.quality = quality
    s.mass = mass
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness = stiff * 0.5
    s.bending_model = "ANGULAR"
    s.bending_stiffness = bend
    s.air_damping = 1.5
    s.tension_damping = s.compression_damping = 5
    s.shrink_min = -loose
    if pin_neck:
        s.vertex_group_mass = "pin"
        s.pin_stiffness = 1.0
    c.distance_min = 0.0025
    c.collision_quality = 3
    c.use_self_collision = False
    end = 1 + move_frames + rest_frames
    mod.point_cache.frame_start, mod.point_cache.frame_end = 1, end
    sc.frame_start, sc.frame_end = 1, end
    for f in range(1, end + 1):
        sc.frame_set(f)
    out = evaluated_mesh(ob)
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.objects.remove(body, do_unlink=True)
    sc.frame_set(1)
    return out, dele


def _fcurves(action):
    if hasattr(action, "fcurves"):
        try:
            return list(action.fcurves)
        except Exception:
            pass
    out = []
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out += list(bag.fcurves)
    return out


# ---------- 縁 ----------
def boundary_loops(F):
    """開いた縁を頂点の列にする"""
    cnt = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]):
            k = (a, b) if a < b else (b, a)
            cnt[k] = cnt.get(k, 0) + 1
    adj = {}
    for (a, b), c in cnt.items():
        if c == 1:
            adj.setdefault(a, []).append(b)
            adj.setdefault(b, []).append(a)
    return _chains(adj)


def _chains(adj):
    loops, seen = [], set()
    # 端のある鎖を先に
    for start in sorted(adj, key=lambda k: len(adj[k]) != 1):
        if start in seen:
            continue
        loop, cur, prev = [start], start, None
        seen.add(start)
        while True:
            nx = [v for v in adj[cur] if v != prev and v not in seen]
            if not nx:
                break
            prev, cur = cur, nx[0]
            loop.append(cur)
            seen.add(cur)
        if len(loop) > 3:
            loops.append(loop)
    return loops


def clip(m, f):
    """f(V) >= 0 の側だけを残す。切り口に新しい頂点を作る。戻り値は (Mesh, 切り口の頂点列のリスト)"""
    s = f(m.V)
    V, UV = list(m.V), list(m.UV) if m.UV is not None else None
    cutv, F, FU, adj = {}, [], [], {}

    def cross(a, b):
        k = (min(a, b), max(a, b))
        if k not in cutv:
            t = s[k[0]] / (s[k[0]] - s[k[1]])
            V.append(m.V[k[0]] * (1 - t) + m.V[k[1]] * t)
            cutv[k] = (len(V) - 1, t)
        return cutv[k][0]
    for i, face in enumerate(m.F):
        sg = [s[v] >= 0 for v in face]
        if all(sg):
            F.append(face)
            FU.append(m.FU[i] if m.FU is not None else None)
            continue
        if not any(sg):
            continue
        nf, nu, cr = [], [], []
        L = len(face)
        for j in range(L):
            a, b = face[j], face[(j + 1) % L]
            if s[a] >= 0:
                nf.append(a)
                if UV is not None:
                    nu.append(m.FU[i][j])
            if (s[a] >= 0) != (s[b] >= 0):
                c = cross(a, b)
                nf.append(c)
                cr.append(c)
                if UV is not None:
                    t = s[a] / (s[a] - s[b])
                    UV.append(m.UV[m.FU[i][j]] * (1 - t) + m.UV[m.FU[i][(j + 1) % L]] * t)
                    nu.append(len(UV) - 1)
        if len(nf) >= 3:
            F.append(nf)
            FU.append(nu)
            if len(cr) == 2 and cr[0] != cr[1]:
                adj.setdefault(cr[0], []).append(cr[1])
                adj.setdefault(cr[1], []).append(cr[0])
    out = Mesh(np.array(V), F, FU if UV is not None else None, np.array(UV) if UV is not None else None)
    return out, _chains(adj)


def resample(P, n, closed=False, smooth=2):
    P = np.asarray(P, float)
    if closed:
        P = np.concatenate([P, P[:1]])
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    t = np.linspace(0, d[-1], n, endpoint=not closed)
    Q = np.stack([np.interp(t, d, P[:, i]) for i in range(3)], 1)
    for _ in range(smooth):
        if closed:
            Q = (np.roll(Q, 1, 0) + 2 * Q + np.roll(Q, -1, 0)) / 4
        else:
            Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    return Q


def band(P, N, width, thick, closed=False, shift=0.0, sides=14, name="band", material=None, width_fn=None):
    """縁に沿う平たい帯。P=縁の点列, N=面の法線。shift>0 で開口側へ寄せる。"""
    P, N = np.asarray(P, float), np.asarray(N, float)
    n = len(P)
    T = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = N - T * (N * T).sum(1, keepdims=True)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    B = np.cross(N, T)
    V, F = [], []
    a = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    # 角の丸い四角に近い断面
    ca, sa = np.cos(a), np.sin(a)
    px, py = np.sign(ca) * np.abs(ca) ** 0.75, np.sign(sa) * np.abs(sa) ** 0.9
    w = np.full(n, width) if width_fn is None else width * width_fn(np.linspace(0, 1, n))
    for i in range(n):
        c = P[i] + B[i] * shift * w[i]
        V.append(c + B[i] * (px[:, None] * w[i] / 2) + N[i] * (py[:, None] * thick / 2))
    V = np.concatenate(V)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(sides):
            l = (k + 1) % sides
            F.append([i * sides + k, j * sides + k, j * sides + l, i * sides + l])
    m = Mesh(V, F)
    ob = m.object(name, material, subdiv=1)
    return ob


def nearest_normals(m, P):
    """点列 P に近いメッシュ頂点の法線"""
    N = m.normals()
    from mathutils.kdtree import KDTree
    k = KDTree(len(m.V))
    for i, v in enumerate(m.V):
        k.insert(v, i)
    k.balance()
    out = []
    for p in P:
        ids = [i for _, i, _ in k.find_n(p, 6)]
        out.append(N[ids].mean(0))
    return np.array(out)


def relax_loop(m, loop, reach=0.016, passes=14, lift=0.0):
    """襟ぐりのギザギザを取る。縁をなめらかな曲線へ寄せ、近くの面もなじませる。"""
    from mathutils.kdtree import KDTree
    P = m.V[loop].copy()
    Q = P.copy()
    for _ in range(passes):
        Q = (np.roll(Q, 1, 0) + 2 * Q + np.roll(Q, -1, 0)) / 4
    Q[:, 2] += lift
    D = Q - P
    k = KDTree(len(loop))
    for i, p in enumerate(P):
        k.insert(p, i)
    k.balance()
    V = m.V.copy()
    on = set(loop)
    for i, v in enumerate(m.V):
        if i in on:
            continue
        _, j, d = k.find(v)
        if d < reach:
            V[i] += D[j] * (1 - d / reach) ** 1.5
    V[loop] = Q
    return Mesh(V, m.F, m.FU, m.UV)


def tuck(inner, outer, depth=0.004, where=None, reach=0.05):
    """inner が outer を突き抜けないよう、内側へ押し込む"""
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons(outer.V.tolist(), outer.F)
    V = inner.V.copy()
    sel = np.ones(len(V), bool) if where is None else where(V)
    for i in np.nonzero(sel)[0]:
        loc, nor, _, d = bvh.find_nearest(V[i].tolist(), reach)
        if loc is None:
            continue
        loc, nor = np.array(loc), np.array(nor)
        sd = (V[i] - loc) @ nor
        if sd > -depth:
            V[i] += nor * (-depth - sd)
    return Mesh(V, inner.F, inner.FU, inner.UV)


def uv_islands(m):
    """UV の島の番号を面ごとに返す"""
    c = components(m.FU, len(m.UV))
    return np.array([c[f[0]] for f in m.FU])


def soften(m, times=6, lam=0.5):
    """布のぎざぎざした折れをならす。縁はその場に留める。"""
    E = set()
    for f in m.F:
        for a, b in zip(f, f[1:] + f[:1]):
            E.add((min(a, b), max(a, b)))
    E = np.array(sorted(E))
    deg = np.bincount(E.ravel(), minlength=len(m.V)).astype(float)
    fixed = np.zeros(len(m.V), bool)
    for l in boundary_loops(m.F):
        fixed[l] = True
    V = m.V.copy()
    for _ in range(times):
        S = np.zeros_like(V)
        np.add.at(S, E[:, 0], V[E[:, 1]])
        np.add.at(S, E[:, 1], V[E[:, 0]])
        N = V + lam * (S / np.maximum(deg, 1)[:, None] - V)
        V = np.where(fixed[:, None], V, N)
    return Mesh(V, m.F, m.FU, m.UV)


def lay_over(inner, outer, gap=0.0025, reach=0.05):
    """inner を outer の外側へ浮かせる(セーターの上に出す襟)"""
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons(outer.V.tolist(), outer.F)
    V = inner.V.copy()
    for i in range(len(V)):
        loc, nor, _, d = bvh.find_nearest(V[i].tolist(), reach)
        if loc is None:
            continue
        loc, nor = np.array(loc), np.array(nor)
        sd = (V[i] - loc) @ nor
        if sd < gap and abs(sd) > 0.8 * d:
            V[i] += nor * (gap - sd)
    return Mesh(V, inner.F, inner.FU, inner.UV)
