"""会議の参加者6人。顔立ち・髪・服・眼鏡・姿勢・視線をここで決める。"""
import math, os, pickle, sys
import numpy as np
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import garment, hair, human, mats
from garment import band, boundary_loops, clip, nearest_normals, resample, subdivide
from hair import smooth, unit
from human import Human, data, mesh_object, to_blender
from paths import CACHE



def cached(name, fn):
    p = os.path.join(CACHE, name + ".pkl")
    if os.path.exists(p):
        return pickle.load(open(p, "rb"))
    v = fn()
    with open(f"{p}.{os.getpid()}", "wb") as f:    # 並行して動く別の仕事に、書きかけを読ませない
        pickle.dump(v, f)
    os.replace(f.name, p)
    return v


# ---------- 姿勢 ----------
def pose(k=1.0, yaw=0, pitch=0, roll=0, lean=0, twist=0, shrug=0):
    """k: 腕を下ろす度合い(0=腕を広げた初期姿勢)。pitch>0 でうつむき、yaw>0 で本人の左を向く。"""
    return {
        "upperarm01.L": [("z", -39 * k), ("x", -20 * k)], "upperarm01.R": [("z", 39 * k), ("x", -20 * k)],
        "clavicle.L": [("z", (-7 + shrug) * k)], "clavicle.R": [("z", (7 - shrug) * k)],
        "lowerarm01.L": [("x", -50 * k), ("y", -14 * k)], "lowerarm01.R": [("x", -50 * k), ("y", 14 * k)],
        "spine03": [("z", lean), ("y", twist)],
        "neck02": [("x", pitch * 0.4), ("y", yaw * 0.35), ("z", roll * 0.4)],
        "head": [("x", pitch * 0.6), ("y", yaw * 0.65), ("z", roll * 0.6)],
    }


def look(hu, target):
    """両目を target(MH 座標)へ向ける回転"""
    M = hu.M[hu.d.bone_index["head"]][:3, :3]
    out = {}
    for s in "LR":
        e = hu.joint(f"eye.{s}", posed=True)
        v = M.T @ (target - e)
        v /= np.linalg.norm(v)
        out[f"eye.{s}"] = [("x", -math.degrees(math.asin(v[1]))), ("y", math.degrees(math.atan2(v[0], v[2])))]
    return out


# ---------- 眉 ----------
def brow_style(s):
    x0, x1 = s.get("x0", 0.013), s.get("x1", 0.054)
    y0, arch, tail, half = s.get("y0", 0.0085), s.get("arch", 0.006), s.get("tail", -0.001), s.get("half", 0.0045)

    def u_(L):
        return np.clip((np.abs(L[:, 0]) - x0) / (x1 - x0), 0, 1)

    def line(u):
        return y0 + arch * np.sin(np.clip(u / 0.72, 0, 1) * math.pi / 2) + (tail - arch) * smooth(0.66, 1.1, u)

    def region(L):
        u = u_(L)
        inside = (np.abs(L[:, 0]) > x0 - 0.001) & (np.abs(L[:, 0]) < x1 + 0.001) & (L[:, 2] > 0.02)
        h = half * (1.0 - 0.60 * smooth(0.55, 1.0, u)) * (0.60 + 0.40 * smooth(0, 0.25, u))
        d = np.abs(L[:, 1] - line(u)) / h
        return inside * np.clip(1.25 - d, 0, 1) * (0.04 + 0.96 * smooth(0, 0.20, u))

    def dir_(L, R, t):
        u = u_(R)
        side = np.sign(R[:, 0])
        above = np.clip((R[:, 1] - line(u)) / half, -1, 1)
        up = 0.95 * (1 - smooth(0.0, 0.30, u)) - 0.55 * smooth(0.5, 1.0, u) - 0.5 * above * smooth(0.1, 0.4, u)
        return np.stack([side * (0.35 + 0.9 * smooth(0, 0.3, u)), up, np.full(len(R), 0.05)], 1)

    def length(R, rng):
        u = u_(R)
        return s.get("length", 0.0078) * (0.72 + 0.4 * np.sin(u * math.pi)) * rng.uniform(0.75, 1.15, len(R))

    return dict(dir=dir_, length=length, layer=lambda R, rng: 0.0002 + 0.0009 * rng.random(len(R)), steps=5, lift=0.22, stiff=0.5, gravity=0.0,
                messy=0.22, hug=lambda L, R, t: np.full(len(L), 0.6), clumps=0, clump=0, frizz=0.0, region=region)


# ---------- 眼鏡 ----------
def tube(name, P, r, material, closed=False, res=6, flat=None):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = res
    sp = cu.splines.new("NURBS" if not closed else "POLY")
    sp.points.add(len(P) - 1)
    for p, q in zip(sp.points, P):
        p.co = (*q, 1)
    sp.use_cyclic_u = closed
    sp.use_endpoint_u = True
    sp.order_u = 4
    cu.use_fill_caps = True
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    cu.materials.append(material)
    return ob


def lens_material(name="lens", strength=1.0):
    n = mats.Nodes(name)
    fr = n.add("ShaderNodeFresnel", ins={"IOR": 1.45})
    tr = n.add("ShaderNodeBsdfTransparent", ins={"Color": (0.97, 0.985, 0.98, 1)})
    gl = n.add("ShaderNodeBsdfGlossy", ins={"Roughness": 0.02, "Color": (0.75, 0.9, 1.0, 1)})
    mx = n.add("ShaderNodeMixShader", ins={0: n.math("MULTIPLY", fr.outputs[0], 0.7 * strength), 1: tr.outputs[0], 2: gl.outputs[0]})
    return n.done(mx.outputs[0])


def glasses(frame, hu, a=0.0260, b=0.0195, n=3.0, r=0.0021, color="#14110f", metal=False, drop=0.004, gap=0.0125, taper=0.10, tilt=7):
    c, R = frame
    W = lambda p: np.asarray(p) @ R + c
    Lc = lambda p: (np.asarray(p) - c) @ R.T
    eyes = [Lc(to_blender(hu.joint(f"eye.{s}", posed=True)[None])[0]) for s in "LR"]
    body = Lc(to_blender(hu.V[:human.BODY_VERTS]))
    sel = (np.abs(body[:, 1] + 0.004) < 0.012) & (body[:, 2] > -0.01) & (body[:, 2] < 0.035)
    side = np.abs(body[sel, 0])
    temple = np.percentile(side[side < 0.085], 97) + 0.0035
    mat = mats.plain("frame", color, rough=0.22 if not metal else 0.25, metal=1.0 if metal else 0.0, spec=0.6, coat=0.0 if metal else 0.6)
    lens = lens_material()
    z0 = max(e[2] for e in eyes) + 0.0125 + gap
    th = math.radians(tilt)
    t = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    obs = []
    for e, s in zip(eyes, (1, -1)):
        cx, cy = s * max(abs(e[0]), a + 0.0085), e[1] - drop
        co, si = np.cos(t), np.sin(t)
        x = a * np.sign(co) * np.abs(co) ** (2 / n)
        y = b * np.sign(si) * np.abs(si) ** (2 / n)
        x = x * (1 + taper * y / b) + s * 0.0012 * y / b
        px = cx + x
        pz = z0 - 1.6 * px ** 2 - math.sin(th) * (-y) * 1.0
        P = np.stack([px, cy + y * math.cos(th), pz], 1)
        obs.append(tube("rim", W(P), r, mat, closed=True))
        # レンズ
        V = np.concatenate([P, P.mean(0, keepdims=True) + [[0, 0, 0.0007]]])
        F = [[i, (i + 1) % 72, 72] for i in range(72)]
        obs.append(mesh_object("lens", W(V), F, material=lens))
        hx = cx + s * (a * (1 + taper) + 0.0022)
        hinge = np.array([hx, cy + b * 0.62, z0 - 1.6 * hx ** 2 - 0.001])
        pts = [hinge, hinge + [s * 0.0035, 0.0006, -0.006], [s * temple, hinge[1] - 0.001, hinge[2] - 0.038], [s * (temple + 0.001), hinge[1] - 0.004, 0.002],
               [s * (temple + 0.0005), hinge[1] - 0.007, -0.012], [s * (temple - 0.003), hinge[1] - 0.020, -0.024], [s * (temple - 0.006), hinge[1] - 0.036, -0.032]]
        obs.append(tube("temple", W(np.array(pts)), r * (0.9 if metal else 1.05), mat))
    # ブリッジ
    xi = min(abs(e[0]) for e in eyes)
    xi = max(xi, a + 0.0085) - a * (1 + taper * 0.4)
    y = eyes[0][1] - drop + b * 0.36
    B = [[xi, y, z0 - 0.0005], [xi * 0.45, y + 0.0032, z0 + 0.0016], [-xi * 0.45, y + 0.0032, z0 + 0.0016], [-xi, y, z0 - 0.0005]]
    obs.append(tube("bridge", W(np.array(B)), r * 0.95, mat))
    return obs


# ---------- 服 ----------
def knit(name, color, scale=520, strength=0.35, color2=None, rough=0.95, sheen=0.18):
    """編み地。細かい縦目 + 毛羽。"""
    n = mats.Nodes(name)
    tc = n.add("ShaderNodeTexCoord").outputs["Object"]
    wv = n.add("ShaderNodeTexWave", wave_type="BANDS", bands_direction="X", ins={"Vector": tc, "Scale": scale / 6.283, "Distortion": 0.6, "Detail": 2.0, "Detail Scale": 2.0})
    h = n.math("ADD", n.math("MULTIPLY", wv.outputs[1], 0.5), n.math("MULTIPLY", n.noise(700, 3, 0.7).outputs[0], 0.9))
    col = mats.srgb(color)
    m = n.mix(col, mats.srgb(color2 or color), n.noise(160, 4, 0.7).outputs[0])
    m = n.mix(m, (0, 0, 0, 1), n.math("MULTIPLY", n.math("SUBTRACT", 1.0, h), 0.16))
    b = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": m, "Roughness": rough, "Normal": n.bump(h, strength, 0.0012), "Sheen Weight": sheen, "Sheen Roughness": 0.45, "Specular IOR Level": 0.15})
    return n.done(b.outputs[0])


def wool(name="wool", color="#1b2233", color2="#242d42"):
    n = mats.Nodes(name)
    t = n.tex(mats.image("outfit_male_elegantsuit01.jpg"))
    bw = n.add("ShaderNodeRGBToBW", ins={"Color": t.outputs[0]}).outputs[0]
    col = n.mix(mats.srgb(color), mats.srgb(color2), n.noise(900, 3, 0.8).outputs[0])
    col = n.mix((0, 0, 0, 1), col, n.math("MINIMUM", n.math("MULTIPLY", bw, 46.0), 1.0))   # 縫い目の暗い線を残す
    nor = n.bump(n.noise(1300, 2, 0.7).outputs[0], 0.3, 0.0006, n.bump(n.noise(14, 3, 0.55, distortion=0.9).outputs[0], 0.6, 0.016))
    b = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": col, "Roughness": 0.82, "Normal": nor, "Sheen Weight": 0.2, "Specular IOR Level": 0.2})
    return n.done(b.outputs[0])


def shirt_tie(name="shirt_tie", tie="#6a2b39"):
    """テクスチャのうち青みのある所だけがネクタイの地。そこを臙脂に塗り替える。"""
    n = mats.Nodes(name)
    t = n.tex(mats.image("outfit_male_elegantsuit01.jpg"))
    sep = n.add("ShaderNodeSeparateColor", ins={0: t.outputs[0]})
    bw = n.add("ShaderNodeRGBToBW", ins={"Color": t.outputs[0]}).outputs[0]
    blue = n.math("DIVIDE", n.math("SUBTRACT", sep.outputs[2], sep.outputs[1]), n.math("ADD", sep.outputs[2], 0.01))
    m = n.add("ShaderNodeMapRange", ins={"Value": blue, "From Min": 0.08, "From Max": 0.26}).outputs[0]
    cloth = n.mix((0, 0, 0, 1), mats.srgb(tie), n.math("MULTIPLY", bw, 17.0))
    white = n.mix((0, 0, 0, 1), (0.96, 1.0, 1.06, 1), n.math("MULTIPLY", bw, 1.22))
    col = n.mix(white, cloth, m)
    nor = n.bump(n.noise(1500, 2, 0.7).outputs[0], 0.15, 0.0005)
    b = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": col, "Roughness": 0.62, "Normal": nor, "Specular IOR Level": 0.3})
    return n.done(b.outputs[0])


class Wear:
    """着せた結果: 物(髪の当たり判定にも使う)と、隠れる素体の頂点"""

    def __init__(self):
        self.objects, self.colliders, self.hidden = [], [], np.zeros(0, int)

    def add(self, ob, collide=True):
        self.objects.append(ob)
        if collide:
            self.colliders.append(ob)
        return ob


def _neck_loop(m):
    loops = boundary_loops(m.F)
    loops.sort(key=lambda l: -m.V[l][:, 2].mean())
    return loops[0]


def _inward(P, N, closed):
    """band() の B が襟ぐりの内側を向くかどうか"""
    T = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else np.gradient(P, axis=0)
    B = np.cross(N, T)
    return 1.0 if ((P.mean(0) - P) * B).sum() > 0 else -1.0


def neckband(wear, m, material, width=0.016, thick=0.0042, n=220, shift=0.35, smoothing=10):
    P = resample(m.V[_neck_loop(m)], n, closed=True, smooth=smoothing)
    N = nearest_normals(m, P)
    for _ in range(12):
        N = (np.roll(N, 1, 0) + N + np.roll(N, -1, 0)) / 3
    return wear.add(band(P, N, width, thick, closed=True, shift=shift * _inward(P, N, True), name="neckband", material=material))


def make_poser(who):
    c = CAST[who]
    return lambda k: Human(c["macro"], c["targets"], pose=pose(k, **c.get("pose", {})))


def draped(who, file, tag, soft=5, **kw):
    mk = make_poser(who)
    m, dele = cached(f"drape_{who}_{tag}", lambda: garment.drape(mk, (0, .25, .5, .75, 1), file, **kw))
    return garment.soften(garment.relax_loop(m, _neck_loop(m)), soft), dele


def covered(hu, m, margin=0.03):
    """襟ぐりより下の素体は、長袖なら見えないので隠す"""
    P = m.V[_neck_loop(m)]
    V = to_blender(hu.V)
    c, r = P.mean(0), np.hypot(P[:, 0] - P[:, 0].mean(), P[:, 1] - P[:, 1].mean()).max()
    far = np.hypot(V[:, 0] - c[0], V[:, 1] - c[1]) > r + 0.012
    return np.nonzero((V[:, 2] < P[:, 2].min() - margin) | (far & (V[:, 2] < P[:, 2].max() - 0.008)))[0]


def wear_tee(hu, who, color="#24272d", color2="#2c2f36"):
    w = Wear()
    m, dele = draped(who, "outfit_male_casualsuit04", "tee", subdiv=2, loose=0.045, bend=0.9)
    for l in boundary_loops(m.F):        # 袖口のぎざぎざを取る
        if abs(m.V[l][:, 0].mean()) > 0.12:
            m = garment.relax_loop(m, l, reach=0.02, passes=40)
    mat = mats.cloth("tee", color, color2=color2, weave=1100, weave_strength=0.3, rough=0.9, sheen=0.12)
    w.add(m.object("tee", mat, subdiv=1))
    neckband(w, m, mat, width=0.018, thick=0.0050, shift=0.4)
    w.hidden = dele
    return w


def wear_knit(hu, who, color="#2f5440", color2="#3b664d"):
    w = Wear()
    m, dele = draped(who, "outfit_male_casualsuit02", "knit", soft=8, subdiv=2, loose=0.10, bend=2.0, inflate=0.009)
    mat = knit("knit", color, color2=color2, scale=900, strength=0.3)
    w.add(m.object("knit", mat, subdiv=1))
    neckband(w, m, knit("rib", color, color2=color, scale=1500, strength=0.6), width=0.021, thick=0.0058, shift=0.45)
    w.hidden = np.union1d(dele, covered(hu, m))
    return w


def _v_cut(m, depth, extra=0.004, power=0.85):
    P = m.V[_neck_loop(m)]
    zs, front = P[:, 2].max(), P[P[:, 1].argmin()]
    half = np.abs(P[:, 0]).max() + extra
    ymid = P[P[:, 2].argmax(), 1]
    cx = P[:, 0].mean()
    zv = front[2] - depth

    def f(V):
        h = half * np.clip((V[:, 2] - zv) / (zs - zv), 0, 1.2) ** power
        s = smooth(ymid + 0.012, ymid - 0.018, V[:, 1])
        return np.where(V[:, 2] > zv, np.abs(V[:, 0] - cx) - h * s, 1.0) + np.where(s > 0, 0, 1.0)
    return f


def wear_sweater(hu, who, color="#3b2f50", color2="#4a3c63", shirt="#dfe5ee"):
    """丸首セーターの上にシャツの襟を出す"""
    w = Wear()
    m, dele = draped(who, "outfit_male_casualsuit02", "sweater", soft=6, subdiv=2, loose=0.06, bend=3.0, inflate=0.009, mass=0.35)
    sm, _ = garment.outfit(hu, "outfit_male_casualsuit03")
    uv0 = np.array([sm.UV[f].mean(0) for f in sm.FU])
    ids = np.nonzero((uv0[:, 0] < 0.15) & (uv0[:, 1] > 0.48))[0]           # 折り返した襟だけ
    c = subdivide(sm.take(ids.tolist()), 2)
    # 襟が大きすぎるので、折り山へ向けて縮める
    P = m.V[_neck_loop(m)].mean(0)
    r = np.hypot(c.V[:, 0] - P[0], c.V[:, 1] - P[1])
    edge = np.concatenate([np.array(l) for l in boundary_loops(c.F)])
    fold = edge[r[edge] < np.percentile(r[edge], 45)]
    D = np.linalg.norm(c.V[:, None] - c.V[fold][None], axis=2)
    c.V = c.V[fold][D.argmin(1)] * 0.42 + c.V * 0.58
    c = garment.lay_over(c, m, 0.0035)
    mat = mats.cloth("shirt", shirt, weave=1500, weave_strength=0.15, rough=0.7, sheen=0.1)
    sh = c.object("collar", mat, subdiv=1)
    so = sh.modifiers.new("solid", "SOLIDIFY")
    so.thickness, so.offset = 0.0016, 1.0
    w.add(sh)
    w.add(m.object("sweater", knit("sweater", color, color2=color, scale=620, strength=0.45), subdiv=0))
    neckband(w, m, mat, width=0.024, thick=0.0060, n=260, shift=0.45)      # 襟の内側に見えるのはシャツの台襟
    w.hidden = np.union1d(dele, covered(hu, m))
    return w


def wear_cardigan(hu, who, color="#54242a", color2="#643238", top="#e4dccd"):
    w = Wear()
    t, dele = draped(who, "outfit_female_casualsuit01", "top", subdiv=2, loose=0.03, bend=1.0)
    m, dele2 = draped(who, "outfit_male_casualsuit02", "cardigan", soft=7, subdiv=2, loose=0.07, bend=2.5, inflate=0.014, mass=0.3)
    cut = _v_cut(m, 0.62, extra=0.016, power=0.60)
    t = garment.tuck(t, m, 0.006, where=lambda V: cut(V) > -0.012)
    tm = mats.cloth("top", top, weave=1300, weave_strength=0.2, rough=0.85, sheen=0.3)
    w.add(t.object("top", tm, subdiv=0))
    neckband(w, t, tm, width=0.014, thick=0.0045)
    m2, _ = clip(m, cut)
    mat = knit("cardigan", color, color2=color2, scale=560, strength=0.5)
    w.add(m2.object("cardigan", mat))
    P = m2.V[_neck_loop(m2)]
    zmin = P[:, 2].min()
    st = int(np.argmin(P[:, 2]))
    P = np.roll(P, -st, 0)
    P = P[P[:, 2] > zmin + 0.03]
    P = resample(P, 260, smooth=6)
    N = nearest_normals(m2, P)
    for _ in range(8):
        N[1:-1] = (N[:-2] + N[1:-1] + N[2:]) / 3
    w.add(band(P, N, 0.028, 0.0075, shift=0.25 * _inward(P, N, False), name="placket", material=knit("rib", color, color2=color, scale=1300, strength=0.6)))
    w.hidden = np.unique(np.concatenate([dele, dele2, covered(hu, t)]))
    return w


def wear_suit(hu, who):
    w = Wear()
    m, dele = garment.outfit(hu, "outfit_male_elegantsuit01")
    isl = garment.uv_islands(m)
    groups = {"shirt": [], "jacket": [], "button": []}
    for k in np.unique(isl):
        ids = np.nonzero(isl == k)[0]
        uv = m.UV[np.unique(np.concatenate([m.FU[i] for i in ids]))]
        c = uv.mean(0)
        if (uv[:, 0].min() > 0.345 and uv[:, 0].max() < 0.495 and uv[:, 1].min() > 0.8) or (0.325 < c[0] < 0.365):
            groups["shirt"] += ids.tolist()
        elif uv[:, 1].min() > 0.885 and c[0] < 0.33:
            groups["button"] += ids.tolist()
        else:
            groups["jacket"] += ids.tolist()
    mt = {"shirt": shirt_tie(), "jacket": wool(), "button": mats.plain("button", "#17181c", rough=0.35)}
    for k, ids in groups.items():
        if ids:
            w.add(m.take(ids).object(k, mt[k], subdiv=2))
    w.hidden = dele
    return w


def wear_hoodie(hu, who, color="#6b4f28", color2="#7a5c33"):
    w = Wear()
    m, dele = draped(who, "outfit_male_casualsuit02", "hoodie", soft=7, subdiv=2, loose=0.055, bend=5.0, inflate=0.008, mass=0.45)
    mat = mats.cloth("fleece", color, color2=color2, weave=800, weave_strength=0.4, rough=0.95, sheen=0.22)
    w.add(m.object("hoodie", mat))
    P = resample(m.V[_neck_loop(m)], 180, closed=True, smooth=14)
    c = P.mean(0)
    out = P - c
    out[:, 2] = 0
    out = unit(out)
    th = np.abs(np.arctan2(out[:, 0], -out[:, 1]))             # 0=正面 π=背中
    t = smooth(0.25, 2.3, th)
    f = smooth(0.0, 0.5, th)
    rx, rz = 0.0105 + 0.030 * t, 0.0100 + 0.026 * t
    cen = P + out * (0.002 + 0.020 * t)[:, None] + np.array([0, 0, 1.0]) * (0.002 + 0.016 * t)[:, None]
    K = 22
    ph = np.linspace(0, 2 * math.pi, K, endpoint=False)
    V, F = [], []
    rng = np.random.default_rng(4)
    k1 = rng.random(6) * 6.28
    for i in range(len(P)):
        a = math.atan2(out[i, 0], -out[i, 1])
        groove = 1 - 0.30 * f[i] * np.exp(-((np.angle(np.exp(1j * (ph - 1.9 - 0.15 * math.sin(a * 2)))) / 0.34) ** 2))
        fold = 1 + 0.07 * np.sin(5 * a + 2 * ph + k1[0]) * t[i] + 0.06 * np.sin(9 * a - 3 * ph + k1[1]) * t[i] + 0.04 * np.sin(13 * a + ph + k1[2])
        r = groove * fold
        V.append(cen[i] + out[i] * (np.cos(ph) * rx[i] * r)[:, None] + np.array([0, 0, 1.0]) * (np.sin(ph) * rz[i] * r)[:, None])
    V = np.concatenate(V)
    n = len(P)
    for i in range(n):
        for k in range(K):
            F.append([i * K + k, ((i + 1) % n) * K + k, ((i + 1) % n) * K + (k + 1) % K, i * K + (k + 1) % K])
    w.add(mesh_object("hood", V, F, material=mat, subdiv=1))
    # ひも
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons(m.V.tolist(), m.F)
    cord = mats.cloth("cord", "#d9d3c6", weave=2500, weave_strength=0.6, rough=0.9)
    tip = mats.plain("tip", "#b9b9b9", rough=0.3, metal=1.0)
    front = P[P[:, 1].argmin()]
    for s, L in ((1, 0.150), (-1, 0.128)):
        pts = []
        for u in np.linspace(0, 1, 9):
            x = front[0] + s * (0.020 + 0.006 * math.sin(u * 2.4) + 0.003 * math.sin(u * 7 + s))
            z = front[2] - 0.004 - L * u
            hit = bvh.ray_cast(Vector((x, front[1] - 0.3, z)), Vector((0, 1, 0)))
            y = (hit[0][1] if hit[0] else front[1]) - 0.0035 - (0.009 if u == 0 else 0.0)
            pts.append([x, y, z])
        w.add(tube("cord", np.array(pts), 0.0019, cord), collide=False)
        w.add(tube("tip", np.array([pts[-1], np.array(pts[-1]) + [0, 0, -0.011]]), 0.0023, tip), collide=False)
    w.hidden = np.union1d(dele, covered(hu, m))
    return w


# ---------- 配役 ----------
EYE_JP = {"eyes/*-eye-epicanthus-in": 0.35, "nose/nose-hump-decr": 0.15}

CAST = {
    "tanaka": dict(
        face={"eye-left-opened-up": 0.12, "eye-right-opened-up": 0.12},
        macro=dict(gender=1, age=47, weight=0.64, muscle=0.45),
        targets={**EYE_JP, "head/head-square": 0.35, "head/head-fat-incr": 0.25, "cheek/*-cheek-volume-incr": 0.15, "nose/nose-scale-horiz-incr": 0.25,
                 "eyes/*-eye-bag-incr": 0.55, "eyes/*-eye-height2-decr": 0.35, "mouth/mouth-laugh-lines-in": 0.5, "neck/neck-double-incr": 0.25,
                 "mouth/mouth-scale-horiz-incr": 0.2, "ears/*-ear-scale-incr": 0.25, "mouth/mouth-angles-down": 0.12},
        skin=dict(tex="skin_middleage_asian_male.jpg", hue=(0.5, 1.03, 0.93)),
        brow=dict(half=0.0040, y0=0.0072, arch=0.0062, tail=0.0025, x1=0.053, count=1150),
        hair=dict(style=hair.style_sidepart(), count=15000, melanin=0.975),
        pose=dict(yaw=-2, pitch=3, roll=-1), wear=wear_suit, seed=11),
    "sato": dict(
        face={"eye-left-opened-up": 0.25, "eye-right-opened-up": 0.25},
        macro=dict(gender=1, age=31, weight=0.42, muscle=0.4),
        targets={**EYE_JP, "head/head-oval": 0.45, "head/head-scale-horiz-decr": 0.12, "chin/chin-width-decr": 0.35, "nose/nose-scale-horiz-decr": 0.2, "nose/nose-hump-incr": 0.2,
                 "mouth/mouth-scale-horiz-decr": 0.2, "eyes/*-eye-scale-incr": 0.12, "mouth/mouth-upperlip-volume-decr": 0.3, "mouth/mouth-lowerlip-volume-decr": 0.3},
        skin=dict(tex="skin_young_asian_male.jpg", hue=(0.5, 0.95, 1.0)),
        brow=dict(half=0.0034, y0=0.0080, arch=0.0055, tail=0.002, count=760),
        hair=dict(style=hair.style_fringe(fringe=0.010, long=1.15), count=15000, melanin=0.95),
        glasses=dict(color="#15110f", r=0.0021),
        pose=dict(yaw=7, pitch=5, roll=2), wear=wear_sweater, seed=12),
    "suzuki": dict(
        face={"eye-left-opened-up": 0.3, "eye-right-opened-up": 0.3},
        macro=dict(gender=0, age=27, weight=0.45),
        targets={**EYE_JP, "head/head-round": 0.30, "eyes/*-eye-scale-incr": 0.25, "nose/nose-scale-horiz-decr": 0.25, "nose/nose-scale-vert-decr": 0.15, "chin/chin-width-decr": 0.35,
                 "mouth/mouth-scale-horiz-decr": 0.15, "cheek/*-cheek-volume-incr": 0.2, "chin/chin-height-decr": 0.2, "mouth/mouth-angles-up": 0.15},
        skin=dict(tex="skin_young_asian_female.jpg", hue=(0.5, 1.0, 1.03)),
        brow=dict(half=0.0029, y0=0.0098, arch=0.0045, tail=0.001, x0=0.014, count=900, length=0.0068),
        hair=dict(style=hair.style_bob(), count=14000, melanin=0.90),
        pose=dict(yaw=-5, pitch=2, roll=4), wear=wear_knit, seed=13),
    "takahashi": dict(
        face={"eye-left-opened-up": 0.18, "eye-right-opened-up": 0.18},
        macro=dict(gender=1, age=35, weight=0.60, muscle=0.66),
        targets={**EYE_JP, "head/head-rectangular": 0.5, "chin/chin-width-incr": 0.35, "chin/chin-prominent-incr": 0.2, "nose/nose-scale-horiz-incr": 0.35, "nose/nose-volume-incr": 0.2,
                 "eyes/*-eye-height2-decr": 0.25, "neck/neck-scale-horiz-incr": 0.25, "cheek/*-cheek-bones-incr": 0.35, "mouth/mouth-lowerlip-volume-incr": 0.15},
        skin=dict(tex="skin_middleage_asian_male.jpg", hue=(0.497, 1.06, 0.86)),
        brow=dict(half=0.0047, y0=0.0058, arch=0.0070, tail=0.0035, x1=0.055, count=1250, length=0.0082),
        hair=dict(style=hair.style_buzz(0.0095), count=17000, melanin=0.97),
        pose=dict(yaw=3, pitch=-2, roll=-3), wear=wear_hoodie, seed=14),
    "watanabe": dict(
        face={"eye-left-opened-up": 0.28, "eye-right-opened-up": 0.28},
        macro=dict(gender=0, age=38, weight=0.40),
        targets={**EYE_JP, "head/head-oval": 0.55, "head/head-scale-vert-incr": 0.2, "cheek/*-cheek-bones-incr": 0.3, "cheek/*-cheek-volume-decr": 0.25, "mouth/mouth-upperlip-volume-decr": 0.25,
                 "mouth/mouth-lowerlip-volume-decr": 0.2, "eyes/*-eye-bag-incr": 0.35, "chin/chin-width-decr": 0.25, "nose/nose-scale-horiz-decr": 0.15, "mouth/mouth-scale-horiz-decr": 0.05},
        skin=dict(tex="skin_middleage_asian_female.jpg", hue=(0.5, 0.92, 1.02)),
        brow=dict(half=0.0026, y0=0.0088, arch=0.0070, tail=0.001, count=900, length=0.0070),
        hair=dict(style=hair.style_long(), count=14000, melanin=0.975),
        glasses=dict(a=0.0238, b=0.0198, n=2.25, r=0.0009, color="#8f8377", metal=True),
        pose=dict(yaw=0, pitch=6, roll=0), wear=wear_cardigan, seed=15),
    "self": dict(
        face={"eye-left-opened-up": 0.18, "eye-right-opened-up": 0.18},
        macro=dict(gender=1, age=29, weight=0.45, muscle=0.42),
        targets={**EYE_JP, "head/head-diamond": 0.3, "chin/chin-width-decr": 0.15, "eyes/*-eye-bag-incr": 0.4, "nose/nose-scale-vert-incr": 0.1, "mouth/mouth-scale-horiz-decr": 0.1,
                 "mouth/mouth-lowerlip-volume-decr": 0.2, "cheek/*-cheek-volume-decr": 0.2},
        skin=dict(tex="skin_young_asian_male.jpg", hue=(0.5, 0.96, 0.97)),
        brow=dict(half=0.0037, y0=0.0076, arch=0.0055, tail=0.002, count=860),
        hair=dict(style=hair.style_fringe(messy=0.40, fringe=0.014, long=1.05, clump_=0.72, clumps=200, vol=1.15, ragged=2.0), count=15000, melanin=0.965),
        pose=dict(yaw=0, pitch=3, roll=1), wear=wear_tee, seed=16),
}


class Person:
    """シーンに人物を1人置く。表情と視線だけを変えて作り直せる(髪と服は使い回す)。"""

    def __init__(self, who):
        self.who, self.c = who, CAST[who]
        self.hu = self._human()
        self.frame = hair.head_frame(self.hu)
        self.eye = Vector(to_blender(((self.hu.joint("eye.L", posed=True) + self.hu.joint("eye.R", posed=True)) / 2)[None])[0])
        self.wear = self.c["wear"](self.hu, who)
        self.skin = mats.skin("skin", scalp=hair.scalp_image(self.c["skin"]["tex"]), **self.c["skin"])
        self.parts = []
        self._body()
        self.glasses = glasses(self.frame, self.hu, **self.c["glasses"]) if "glasses" in self.c else []
        self.strands = []
        self._hair()

    def _human(self, gaze=(0.0, -0.13, 0.62), expression=None):
        """gaze: 見ている点(m)。両目の中点から見た (左右, 上下, 手前)"""
        c = self.c
        p = pose(1.0, **c.get("pose", {}))
        expression = {**c.get("face", {}), **(expression or {})}
        hu = Human(c["macro"], c["targets"], expression, p)
        mid = (hu.joint("eye.L", posed=True) + hu.joint("eye.R", posed=True)) / 2
        p.update(look(hu, mid + np.array(gaze) * 10))
        return Human(c["macro"], c["targets"], expression, p)

    def _body(self):
        d = data()
        vis = np.ones(len(self.hu.V), bool)
        vis[self.wear.hidden] = False
        keep = [i for i, f in enumerate(d.F) if f.max() < human.BODY_VERTS and vis[f].any()]
        self.body = mesh_object("body", to_blender(self.hu.V), d.F[keep], d.FUV[keep], d.UV, self.skin, subdiv=2)
        self.parts = [self.body]
        iris = self.c.get("iris", "eyes_darkbrown.png")
        lash = 0.5 if self.c["macro"]["gender"] else 1.0      # 男性はまつ毛を薄くする
        for f, m in [("eyes_high-poly", mats.eye("eye", iris, white="#e2dad6", glow=self.c.get("glow", 0.0))),
                     ("eyelashes_eyelashes01", mats.card("lash", "eyelashes_eyelashes01.png", "#0c0a09", density=lash)),
                     ("teeth_teeth_base", mats.plain("teeth", "#b0a595", rough=0.35, coat=0.2))]:
            _, V, F, FU, UV, _ = self.hu.proxy(f)
            self.parts.append(mesh_object(f, to_blender(V), F, FU, UV, m, subdiv=1 if "eyes" in f else 0))

    def rebuild(self, gaze, expression=None):
        """視線と表情を変えて、顔だけ作り直す"""
        for o in self.parts:
            bpy.data.objects.remove(o, do_unlink=True)
        self.hu = self._human(gaze, expression)
        self._body()

    def _hair(self):
        h = self.c["hair"]
        H = hair.Head(self.body, self.wear.colliders, self.frame)
        mat = hair.hair_material("hair", melanin=h["melanin"], redness=0.3)
        tex = self.c["skin"]["tex"]
        self.strands.append(hair.make(H, tex, h["style"], h["count"], 0.000058, mat, seed=self.c["seed"], child=h.get("child", 5), region=h.get("region"), cache=os.path.join(CACHE, f"hair_{self.who}.npy")))
        b = self.c["brow"]
        st = brow_style(b)
        rng = np.random.default_rng(self.c["seed"] + 100)
        P, N = hair.sample_roots(H, np.ones((8, 8), np.float32), b["count"], rng, st["region"])
        pts, _ = hair.grow(H, P, N, st, rng)
        self.strands.append(hair.curves_object("brow", pts, 0.000050, hair.hair_material("brow", melanin=0.93, redness=0.35, rough=0.4), taper=0.3))

    @property
    def objects(self):
        return self.parts + self.wear.objects + self.glasses + self.strands


def figure(feet, yaw=0.0, bow=0.0):
    """廊下に立つ、黒い服の男。feet は床の上の立ち位置、bow は身をかがめる度合い(0..1)。

    小さなタイルでも一目で人と分かるよう、頭・首・肩・脚の輪郭を隠さない。目は黒く抜いてある。
    """
    p = {"clavicle.L": [("z", -7)], "clavicle.R": [("z", 7)]}
    for side, s in (("L", 1), ("R", -1)):
        p[f"upperarm01.{side}"] = [("z", -41 * s), ("x", 8 - 34 * bow)]
        p[f"lowerarm01.{side}"] = [("x", 24 - 8 * bow), ("z", 29 * s), ("y", -20 * s)]
        p[f"upperleg01.{side}"] = [("z", -7.5 * s)]
        p[f"foot.{side}"] = [("z", 7.5 * s)]
    for k, a in (("spine05", 9), ("spine04", 7), ("spine03", 7), ("spine01", 9), ("neck01", 12), ("neck02", 6)):
        p[k] = [("x", a * bow)]
    p["head"] = [("x", 4 - 36 * bow), ("z", 13 * bow)]
    hu = Human(dict(gender=1, age=38, weight=0.34, height=0.60), {"eyes/*-eye-height2-incr": 0.5}, None, p)
    d, objects, tex = data(), [], "skin_middleage_asian_male.jpg"
    wear = Wear()
    m, hidden = garment.outfit(hu, "outfit_male_elegantsuit01", top=False)
    suit = wear.add(m.object("figsuit", mats.cloth("figcloth", "#0e0e11", rough=0.95, sheen=0.05), subdiv=1))
    _, V, F, FU, UV, inshoe = hu.proxy("shoes_shoes02")
    objects += [suit, mesh_object("figshoes", to_blender(V), F, FU, UV, mats.plain("figshoe", "#0a0a0b", rough=0.4), subdiv=1)]
    vis = np.ones(len(hu.V), bool)
    vis[np.union1d(hidden, inshoe)] = False
    keep = [i for i, f in enumerate(d.F) if f.max() < human.BODY_VERTS and vis[f].any()]
    body = mesh_object("figbody", to_blender(hu.V), d.F[keep], d.FUV[keep], d.UV, mats.skin("figskin", tex, hue=(0.5, 0.35, 0.55), scalp=hair.scalp_image(tex)), subdiv=1)
    _, V, F, FU, UV, _ = hu.proxy("eyes_high-poly")
    objects += [body, mesh_object("figeyes", to_blender(V), F, FU, UV, mats.plain("figeye", "#000000", rough=1.0, spec=0.0))]
    H = hair.Head(body, wear.colliders, hair.head_frame(hu))
    objects.append(hair.make(H, tex, hair.style_sidepart(), 9000, 0.000075, hair.hair_material("fighair", melanin=0.995, rough=0.5), seed=33, child=5,
                             cache=os.path.join(CACHE, f"hair_figure_{round(bow * 100)}.npy")))
    V = to_blender(hu.V[:human.BODY_VERTS])
    sole = V[V[:, 2] < V[:, 2].min() + 0.03]
    root = bpy.data.objects.new("figure", None)
    bpy.context.scene.collection.objects.link(root)
    for o in objects:
        o.parent = root
    from mathutils import Matrix
    origin = Vector((0.0, sole[:, 1].mean(), V[:, 2].min() - 0.008))
    root.matrix_world = Matrix.Translation(Vector(feet)) @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Translation(-origin)
    return root, objects
