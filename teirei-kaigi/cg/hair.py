"""髪を1本ずつ生やす。

頭皮の範囲は、髪が描き込まれた肌テクスチャと、描き込みのない版(_bare)の差から取る。
1本ごとに、根元から少しずつ「櫛の向き + 重力」で伸ばし、頭と服にめり込んだら押し出す。
座標は Blender(m, Z上, -Y手前)。頭の向きに合わせて H(head frame)で考える。
"""
import math, os
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from human import asset
from paths import CACHE


def _load_gray(name):
    img = bpy.data.images.load(asset("textures", name), check_existing=True)
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[..., :3].mean(2)


def scalp_mask(skin_tex):
    """UV 空間の頭皮の濃さ(0..1)。"""
    a = _load_gray(skin_tex)
    b = _load_gray(skin_tex.replace(".jpg", "_bare.jpg"))
    m = np.clip((b - a - 0.03) / 0.13, 0, 1)
    k = 9
    for ax in (0, 1):  # 毛穴の斑を均す
        c = np.cumsum(np.concatenate([np.zeros_like(np.take(m, [0], ax)), m], ax), ax)
        n = m.shape[ax]
        lo, hi = np.clip(np.arange(n) - k, 0, n), np.clip(np.arange(n) + k + 1, 0, n)
        m = (np.take(c, hi, ax) - np.take(c, lo, ax)) / (2 * k + 1)
    return np.clip(m * 1.35, 0, 1)


def evaluated(ob):
    """細分化後のメッシュを三角形で取り出す。"""
    dg = bpy.context.evaluated_depsgraph_get()
    me = ob.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles()
    nv, nt = len(me.vertices), len(me.loop_triangles)
    co = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", co)
    nor = np.empty(nv * 3, np.float32); me.vertices.foreach_get("normal", nor)
    tv = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get("vertices", tv)
    tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get("loops", tl)
    uv = np.empty(len(me.loops) * 2, np.float32)
    if me.uv_layers:
        me.uv_layers[0].data.foreach_get("uv", uv)
    return co.reshape(-1, 3), nor.reshape(-1, 3), tv.reshape(-1, 3), uv.reshape(-1, 2)[tl.reshape(-1, 3)]


class Head:
    """頭の座標系。c=頭の中心、軸は右(+X=本人の左)・上・前。"""

    def __init__(self, body_ob, colliders=(), frame=None):
        self.co, self.nor, self.tri, self.uv = evaluated(body_ob)
        polys = [self.tri.tolist()]
        verts = [self.co]
        off = len(self.co)
        for ob in colliders:
            co, _, tri, _ = evaluated(ob)
            verts.append(co); polys.append((tri + off).tolist()); off += len(co)
        self.bvh = BVHTree.FromPolygons(np.concatenate(verts).tolist(), sum(polys, []), all_triangles=True)
        self.c, self.R = frame  # R の行 = (右, 上, 前)

    def local(self, p):
        return (np.asarray(p) - self.c) @ self.R.T

    def world(self, v):
        return np.asarray(v) @ self.R


def sample_roots(head, mask, n, rng, region=None):
    A, B, C = (head.co[head.tri[:, i]] for i in range(3))
    area = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2
    uvc = head.uv.mean(1)
    h, w = mask.shape
    dens = mask[np.clip((uvc[:, 1] * h).astype(int), 0, h - 1), np.clip((uvc[:, 0] * w).astype(int), 0, w - 1)]
    L = head.local((A + B + C) / 3)
    dens = np.where(L[:, 1] > -0.13, dens, 0)
    if mask.size > 100:
        from mathutils.kdtree import KDTree
        k = KDTree(len(L))
        for i, p in enumerate(L):
            k.insert(p, i)
        k.balance()
        up = np.nonzero(L[:, 1] > -0.08)[0]
        m2 = dens.copy()
        for i in up:
            m2[i] = max(dens[i], dens[k.find((-L[i, 0], L[i, 1], L[i, 2]))[1]])
        dens = m2
    if region is not None:
        dens = dens * region(L)
    pr = area * dens
    t = rng.choice(len(pr), size=n, p=pr / pr.sum())
    u, v = rng.random(n), rng.random(n)
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    P = A[t] + (B[t] - A[t]) * u[:, None] + (C[t] - A[t]) * v[:, None]
    N = head.nor[head.tri[t]].mean(1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    return P, N


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def noise3(p, seed, freq):
    """なめらかなベクトルノイズ(正弦波の重ね合わせ)。"""
    r = np.random.default_rng(seed)
    out = np.zeros_like(p)
    for _ in range(5):
        k = r.normal(size=(3, 3)) * freq
        ph = r.random(3) * 2 * math.pi
        out += np.sin(p @ k.T + ph)
    return out / 5


def grow(head, P, N, style, rng):
    """style: dir(L, rootL, s) → 櫛の向き(頭の座標系), length(rootL), steps, lift, stiff, gravity, layer(厚み)"""
    n, K = len(P), style["steps"]
    rootL = head.local(P)
    NL = N @ head.R.T
    length = style["length"](rootL, rng)
    seg = (length / K)[:, None]
    lay = style["layer"](rootL, rng)          # その1本が頭から何 m 浮くか
    d = unit(NL * style["lift"] + style["dir"](rootL, rootL, 0.0))
    pts = np.empty((n, K + 1, 3))
    p = P.copy()
    pts[:, 0] = p - N * 0.0006
    down = np.array([0, -1.0, 0])
    fn = head.bvh.find_nearest
    jitter = noise3(rootL, int(rng.integers(1 << 30)), 60) * style.get("messy", 0.0)
    alive = np.ones(n, bool)
    for k in range(1, K + 1):
        s = k / K
        L = head.local(p)
        t = style["dir"](L, rootL, s) + jitter * (0.4 + s)
        d = unit(d * (1 - style["stiff"]) + unit(t) * style["stiff"] + down * style["gravity"] * s)
        if "avoid" in style:
            d = unit(d + style["avoid"](L, rootL, s))
        q = p + head.world(d) * seg
        hug = style["hug"](L, rootL, s) if "hug" in style else np.zeros(n)
        off = lay * min(1.0, s * 3.2) + 0.0008
        for i in range(n):
            if not alive[i]:
                continue
            loc, nor, _, dist = fn(Vector(q[i]), 0.06)
            if loc is None:
                continue
            sd = (q[i][0] - loc[0]) * nor[0] + (q[i][1] - loc[1]) * nor[1] + (q[i][2] - loc[2]) * nor[2]
            if sd < off[i]:
                q[i] += np.array(nor) * (off[i] - sd)
            elif hug[i] > 0:
                q[i] -= np.array(nor) * (sd - off[i]) * hug[i]
        nd = head.local(q) - head.local(p)
        d = unit(nd)
        if "cut" in style:  # 切りそろえ: 線を越えたら、そこで止める
            c = style["cut"](head.local(q), rootL, rng)
            stop = alive & c
            q = np.where((alive & ~stop)[:, None], q, p)
            alive &= ~stop
        p = q
        pts[:, k] = p
    return pts, rootL


def clump(pts, rootL, rng, count, strength, power=1.3, side=None):
    """束にまとめる。毛先ほど束の中心に寄る。side が違う(分け目の反対側)髪とは束ねない。"""
    n, K1, _ = pts.shape
    cen = rng.choice(n, size=min(count, n), replace=False)
    a = rootL.copy()
    if side is not None:
        a = np.concatenate([a, side(rootL)[:, None] * 0.5], 1)
    best = np.empty(n, int)
    for i in range(0, n, 4000):
        d2 = ((a[i:i + 4000, None] - a[cen][None]) ** 2).sum(2)
        best[i:i + 4000] = cen[d2.argmin(1)]
    s = np.linspace(0, 1, K1) ** power
    st = strength * rng.uniform(0.55, 1.0, n)
    w = (s[None] * st[:, None])[..., None]
    return pts * (1 - w) + pts[best] * w, best


def frizz(pts, rng, amp, freq=3.0):
    n, K1, _ = pts.shape
    s = np.linspace(0, 1, K1)
    ph = rng.random((n, 3, 2)) * 2 * math.pi
    am = rng.normal(size=(n, 3, 2)) * amp
    w = np.zeros_like(pts)
    for j in range(2):
        w += am[:, None, :, j] * np.sin(s[None, :, None] * freq * (j + 1) * math.pi + ph[:, None, :, j]) * s[None, :, None]
    return pts + w


def curves_object(name, pts, radius, material, taper=0.35):
    n, K1, _ = pts.shape
    hc = bpy.data.hair_curves.new(name)
    hc.add_curves([K1] * n)
    hc.attributes["position"].data.foreach_set("vector", pts.astype(np.float32).ravel())
    r = radius * (1 - (1 - taper) * np.linspace(0, 1, K1) ** 2.2)
    ra = hc.attributes.get("radius") or hc.attributes.new("radius", "FLOAT", "POINT")
    ra.data.foreach_set("value", np.tile(r, n).astype(np.float32))
    ob = bpy.data.objects.new(name, hc)
    bpy.context.scene.collection.objects.link(ob)
    hc.materials.append(material)
    return ob


def hair_material(name, melanin=0.92, redness=0.35, rough=0.28, radial=0.35, random=0.25, tint=None):
    m = bpy.data.materials.new(name)
    t = m.node_tree
    t.nodes.clear()
    o = t.nodes.new("ShaderNodeOutputMaterial")
    b = t.nodes.new("ShaderNodeBsdfHairPrincipled")
    b.model = "CHIANG"
    b.parametrization = "MELANIN"
    for k, v in {"Melanin": melanin, "Melanin Redness": redness, "Roughness": rough, "Radial Roughness": radial,
                 "Random Color": random, "Random Roughness": 0.2, "Coat": 0.0}.items():
        if k in b.inputs:
            b.inputs[k].default_value = v
    if tint:
        b.inputs["Tint"].default_value = tint
    info = t.nodes.new("ShaderNodeHairInfo")
    t.links.new(info.outputs["Random"], b.inputs["Random"])
    t.links.new(b.outputs[0], o.inputs[0])
    return m


# ---------- 髪型 ----------
# 頭の座標系: x=本人の左が +、y=上、z=前。中心は目の少し上。単位 m。
# 目安: 頭頂 y≈0.10、額の生え際 y≈0.055 z≈0.08、耳 x≈±0.075 y≈-0.02、あご y≈-0.12

def _down(L):
    return np.broadcast_to(np.array([0, -1.0, 0]), L.shape)


def _v(x, y, z):
    return np.stack(np.broadcast_arrays(x, y, z), 1).astype(float)


def _hug(top=0.6, low=0.0, y0=-0.03, y1=0.02):
    return lambda L, R, s: low + (top - low) * smooth(y0, y1, L[:, 1])


def style_sidepart(part_x=0.030):
    """田中: 七三。分け目から反対側へ流し、側面と後ろは短く下ろす。"""
    def dir_(L, R, s):
        x, y, z = R[:, 0], R[:, 1], R[:, 2]
        top = smooth(0.030, 0.062, y)
        big = x < part_x                                       # 髪の多い側(本人の右)
        front = smooth(0.03, 0.07, z)
        ctop = _v(np.where(big, -1.0, 0.8), np.where(big, 0.05, -0.5), np.where(big, -0.30 - 0.25 * (1 - front), -0.5))
        ctop = ctop + (front * top)[:, None] * _v(0.0, np.where(big, 0.75 - 1.3 * s, 0.1), np.where(big, 0.10 - 0.25 * s, 0.0))
        cside = _v(0.0, -1.0, np.where(z > 0.01, -0.35, -0.12))
        return ctop * top[:, None] + cside * (1 - top[:, None])

    def length(R, rng):
        top = smooth(0.02, 0.07, R[:, 1])
        side = 0.011 + 0.012 * smooth(-0.07, 0.03, R[:, 1])
        small = (R[:, 0] >= part_x) * 0.022
        return (side * (1 - top) + (0.068 - small) * top) * rng.uniform(0.85, 1.08, len(R))

    def layer(R, rng):
        top = smooth(0.02, 0.08, R[:, 1])
        u = rng.random(len(R))
        big = (R[:, 0] < part_x).astype(float)
        return (0.0035 + (0.007 + 0.006 * big) * top + 0.006 * big * top * smooth(0.02, 0.07, R[:, 2])) * (0.15 + 0.85 * u)
    return dict(dir=dir_, length=length, layer=layer, steps=12, lift=0.55, stiff=0.5, gravity=0.06, messy=0.07, hug=_hug(0.75, 0.55),
                side=lambda R: (R[:, 0] < part_x).astype(float), clumps=520, clump=0.5, frizz=0.0006, spread=0.0010)


def style_fringe(crown=(0.010, 0.10, -0.040), messy=0.16, fringe=0.012, long=1.0, clump_=0.6, clumps=260, vol=1.0, ragged=1.0):
    """佐藤・自分: つむじから放射状に流れ、前髪が額にかかる。"""
    cr = np.array(crown)

    def dir_(L, R, s):
        rad = unit((L - cr) * [1, 0.25, 1])
        fall = smooth(0.0, 0.6, s)
        swirl = np.cross(rad, [0, 1.0, 0]) * 0.25
        return rad * (1 - 0.5 * fall) + swirl + _down(L) * (0.25 + 0.8 * fall)

    def length(R, rng):
        y, z = R[:, 1], R[:, 2]
        front = smooth(0.01, 0.065, z)
        top = smooth(0.0, 0.075, y)
        L = 0.034 + 0.044 * top + 0.026 * front
        nape = smooth(0.0, -0.06, y) * (1 - front)
        L = L * (1 - nape) + 0.018 * nape
        side = smooth(0.045, 0.01, y) * (1 - nape) * smooth(-0.03, 0.02, z)
        L = L * (1 - 0.35 * side)
        return L * long * rng.uniform(0.72, 1.12, len(R))

    def layer(R, rng):
        top = smooth(-0.02, 0.08, R[:, 1])
        return (0.005 + 0.014 * top) * vol * (0.1 + 0.9 * rng.random(len(R)))

    def cut(L, R, rng):
        edge = fringe + ragged * (0.006 * np.sin(R[:, 0] * 190 + R[:, 2] * 90) + 0.004 * np.sin(R[:, 0] * 517 + 1.0))
        return (L[:, 2] > 0.05) & (np.abs(L[:, 0]) < 0.058) & (L[:, 1] < edge)
    return dict(dir=dir_, length=length, layer=layer, cut=cut, steps=14, lift=0.6, stiff=0.4, gravity=0.14, messy=messy, hug=_hug(0.5, 0.25),
                clumps=clumps, clump=clump_, frizz=0.0012, spread=0.0011)


def style_bob(bangs=0.008, hem=-0.098):
    """鈴木: ぱっつん前髪のボブ。"""
    cr = np.array([0.0, 0.105, -0.025])

    def dir_(L, R, s):
        rad = unit((L - cr) * [1, 0.2, 1])
        fall = smooth(0.0, 0.3, s)
        inward = smooth(-0.005, -0.085, L[:, 1])[:, None] * _v(-np.sign(L[:, 0]) * 0.62, 0.0, 0.0)
        return rad * (1 - 1.0 * fall) + _down(L) * (0.25 + 1.0 * fall) + inward

    def avoid(L, R, s):  # 顔の前に垂れない(前髪の幅より外側は、頬の横へ逃がす)
        w = smooth(0.02, 0.045, L[:, 2]) * (np.abs(R[:, 0]) > 0.050) * smooth(0.078, 0.060, np.abs(L[:, 0]))
        return _v(np.sign(R[:, 0]) * w * 0.55, 0.0, -0.45 * w)

    def length(R, rng):
        return 0.26 * rng.uniform(0.97, 1.0, len(R))

    def layer(R, rng):
        bang = (R[:, 2] > 0.030) & (np.abs(R[:, 0]) <= 0.052)
        return (0.006 + 0.011 * smooth(-0.02, 0.09, R[:, 1])) * (0.1 + 0.9 * rng.random(len(R))) * np.where(bang, 0.72, 1.0)

    def cut(L, R, rng):
        e = rng.normal(0, 0.0014, len(L))
        front = (L[:, 2] > 0.030) & (np.abs(R[:, 0]) <= 0.050 + 0.004 * np.sin(R[:, 1] * 400))
        return np.where(front, L[:, 1] < bangs + e, L[:, 1] < hem + e)
    return dict(dir=dir_, length=length, layer=layer, cut=cut, avoid=avoid, steps=40, lift=0.4, stiff=0.5, gravity=0.3, messy=0.02, hug=_hug(0.6, 0.0, 0.0, 0.05),
                clumps=700, clump=0.35, frizz=0.0009, spread=0.0011)


def style_long(hem=-0.34):
    """渡辺: センター分けのロング。頬の横を通って胸まで下りる。"""
    def dir_(L, R, s):
        side = np.where(R[:, 0] >= 0, 1.0, -1.0)
        up = smooth(0.005, 0.075, L[:, 1])
        front = smooth(0.0, 0.06, R[:, 2])
        ctop = _v(side, -0.35, 0.05 - 0.45 * (1 - front))
        cdown = _v(side * 0.05, -1.0, 0.05 * front)
        return ctop * up[:, None] + cdown * (1 - up[:, None])

    def avoid(L, R, s):
        side = np.where(R[:, 0] >= 0, 1.0, -1.0)
        half = 0.064 + 0.006 * smooth(0.0, -0.06, L[:, 1])      # 顔の半幅
        w = smooth(0.015, 0.045, L[:, 2]) * smooth(half + 0.010, half - 0.004, np.abs(L[:, 0])) * smooth(0.075, 0.045, L[:, 1])
        return _v(side * w * 2.2, 0.0, -0.3 * w)

    def length(R, rng):
        return 0.48 * rng.uniform(0.93, 1.0, len(R))

    def layer(R, rng):
        return (0.005 + 0.010 * smooth(0.0, 0.09, R[:, 1])) * (0.1 + 0.9 * rng.random(len(R)))

    def cut(L, R, rng):
        return L[:, 1] < hem + rng.normal(0, 0.006, len(L))
    return dict(dir=dir_, length=length, layer=layer, cut=cut, avoid=avoid, steps=44, lift=0.25, stiff=0.5, gravity=0.35, messy=0.03, hug=_hug(0.7, 0.0, 0.0, 0.05),
                side=lambda R: (R[:, 0] >= 0).astype(float), clumps=460, clump=0.45, frizz=0.0018, spread=0.0012)


def style_buzz(length_=0.0085):
    """高橋: 坊主に近い短髪。"""
    def dir_(L, R, s):
        return unit(R * [1, 0.6, 1]) * 0.7 + _down(L) * 0.15 + np.array([0, 0, 0.3])

    def length(R, rng):
        top = smooth(-0.01, 0.07, R[:, 1])
        return (0.0030 + (length_ - 0.0030) * top) * rng.uniform(0.75, 1.1, len(R))

    def layer(R, rng):
        return 0.002 * rng.random(len(R))
    return dict(dir=dir_, length=length, layer=layer, steps=4, lift=2.2, stiff=0.3, gravity=0.0, messy=0.2, clumps=0, clump=0, frizz=0.0, spread=0.0014)


def children(pts, k, spread, rng, tip=1.6):
    """1本を k 本に増やす。根元を少しずらし、毛先ほど離す。"""
    n, K1, _ = pts.shape
    out = np.repeat(pts, k, axis=0)
    o = rng.normal(size=(n * k, 1, 3)) * spread
    s = np.linspace(0, 1, K1)[None, :, None]
    o2 = rng.normal(size=(n * k, 1, 3)) * spread * tip
    return out + o + o2 * s


def make(head, skin_tex, style, count, radius, material, seed=1, region=None, name="hair", child=4, cache=None):
    """count = 力学を計算する本数。描くのは count * child 本。"""
    import os
    if cache and os.path.exists(cache):
        return curves_object(name, np.load(cache), radius, material)
    rng = np.random.default_rng(seed)
    P, N = sample_roots(head, scalp_mask(skin_tex), count, rng, region)
    pts, rootL = grow(head, P, N, style, rng)
    if style.get("clumps"):
        pts, _ = clump(pts, rootL, rng, style["clumps"], style["clump"], side=style.get("side"))
    if child > 1:
        pts = children(pts, child, style.get("spread", 0.0011), rng)
    if style.get("frizz"):
        pts = frizz(pts, rng, style["frizz"])
    if cache:
        np.save(cache, pts.astype(np.float32))
    return curves_object(name, pts, radius, material)


def scalp_image(skin_tex):
    """頭皮の濃さをテクスチャとして書き出す(肌マテリアルで髪の根元を暗くするため)。"""
    path = os.path.join(CACHE, "scalp_" + skin_tex.replace(".jpg", ".png"))
    if not os.path.exists(path):
        m = scalp_mask(skin_tex)[::2, ::2]
        h, w = m.shape
        img = bpy.data.images.new("scalp", w, h)
        img.colorspace_settings.name = "Non-Color"
        img.pixels.foreach_set(np.repeat(m[..., None], 4, 2).astype(np.float32).ravel())
        img.filepath_raw = path
        img.file_format = "PNG"
        img.save()
    return path


def head_frame(hu):
    """頭の中心(目の少し上)と軸。頭の回転(首のポーズ)に追従する。"""
    from human import to_blender, BODY_VERTS
    eye = (hu.joint("eye.L", posed=True) + hu.joint("eye.R", posed=True)) / 2
    i = hu.d.bone_index["head"]
    M = hu.M[i][:3, :3]
    up, right, fwd = M @ [0, 1, 0], M @ [1, 0, 0], M @ [0, 0, 1]
    V = hu.V[:BODY_VERTS]
    near = np.abs((V - eye) @ up) < 0.25
    near &= np.linalg.norm((V - eye) - np.outer((V - eye) @ fwd, fwd), axis=1) < 1.2
    z = (V[near] - eye) @ fwd
    c = eye + up * 0.12 + fwd * ((z.max() + z.min()) / 2)
    cb = to_blender(c[None])[0]
    R = np.stack([to_blender(v[None])[0] * 10 for v in (right, up, fwd)])
    return cb, R
