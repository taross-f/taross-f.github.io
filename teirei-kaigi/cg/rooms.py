"""参加者それぞれの部屋。原点は、その人の両目の中点。x=画面の右、y=奥、z=上(m)。

狭い画面では左右が切れて中央(幅 約0.75×高さ)だけが映るので、異変に使う小物
(植物・窓・ドア)は必ずその中に置く。
"""
import math, os, random
import numpy as np
import bpy
from mathutils import Vector

import mats
from human import mesh_object
from mats import Nodes, srgb
from paths import PICTURES as PICT

FLOOR, CEIL = -1.18, 1.26


# ---------- 部品 ----------
class Room:
    def __init__(self, eye):
        self.E = Vector(eye)
        self.objects, self.lights, self.named = [], [], {}

    def W(self, *p):
        return self.E + Vector(p)

    def _reg(self, ob, name=None):
        self.objects.append(ob)
        if name:
            self.named.setdefault(name, []).append(ob)
        return ob

    def box(self, c, s, mat, bevel=0.003, rot=0.0, name=None):
        x, y, z = (v / 2 for v in s)
        V = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
        F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        ob = mesh_object("box", np.array(V), F, material=mat, smooth=False)
        ob.location = self.W(*c)
        ob.rotation_euler[2] = rot
        if bevel:
            b = ob.modifiers.new("b", "BEVEL")
            b.width, b.segments = min(bevel, min(s) * 0.3), 2
        return self._reg(ob, name)

    def image(self, c, w, h, path, rough=0.5, emission=0.0, rot=0.0, name=None, tilt=0.0):
        """正面を向いた絵"""
        V = np.array([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)])
        ob = mesh_object("image", V, [(0, 1, 2, 3)], [[0, 1, 2, 3]], np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float), image_mat(path, rough, emission))
        ob.location = self.W(*c)
        ob.rotation_euler = (tilt, 0, rot)
        return self._reg(ob, name)

    def lathe(self, c, profile, mat, seg=48, name=None, scale=(1, 1, 1)):
        P = np.array(profile, float)
        a = np.linspace(0, 2 * math.pi, seg, endpoint=False)
        V = np.concatenate([np.stack([r * np.cos(a), r * np.sin(a), np.full(seg, z)], 1) for r, z in P]) * np.array(scale)
        F = []
        for i in range(len(P) - 1):
            for k in range(seg):
                l = (k + 1) % seg
                F.append([i * seg + k, i * seg + l, (i + 1) * seg + l, (i + 1) * seg + k])
        ob = mesh_object("lathe", V, F, material=mat)
        ob.location = self.W(*c)
        return self._reg(ob, name)

    def rod(self, a, b, r, mat, name=None):
        a, b = self.W(*a), self.W(*b)
        cu = bpy.data.curves.new("rod", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", r, 6, True
        sp = cu.splines.new("POLY")
        sp.points.add(1)
        sp.points[0].co, sp.points[1].co = (*a, 1), (*b, 1)
        cu.materials.append(mat)
        ob = bpy.data.objects.new("rod", cu)
        bpy.context.scene.collection.objects.link(ob)
        return self._reg(ob, name)

    def curtain(self, x0, x1, y, z0, z1, mat, folds=14, depth=0.035, seed=1, name=None):
        rng = np.random.default_rng(seed)
        nx, nz = folds * 14, 40
        u = np.linspace(0, 1, nx)
        ph = np.cumsum(rng.uniform(0.75, 1.25, nx)); ph = ph / ph[-1] * folds * 2 * math.pi
        amp = 0.7 + 0.5 * np.interp(u, np.linspace(0, 1, 9), rng.random(9))
        V = []
        for j in range(nz):
            t = j / (nz - 1)
            z = z1 + (z0 - z1) * t
            w = np.sin(ph + 0.35 * np.sin(t * 2.2 + u * 9)) * depth * amp * (0.55 + 0.45 * t)
            w += np.sin(ph * 0.31 + t * 1.3) * depth * 0.35 * t
            V.append(np.stack([x0 + (x1 - x0) * u + np.cos(ph) * depth * 0.18, y + w, np.full(nx, z)], 1))
        V = np.concatenate(V)
        F = [[j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i] for j in range(nz - 1) for i in range(nx - 1)]
        ob = mesh_object("curtain", V, F, material=mat)
        ob.location = self.E
        return self._reg(ob, name)

    def area(self, loc, target, size, energy, color="#ffffff", size_y=None, spread=180):
        l = bpy.data.lights.new("area", "AREA")
        l.size, l.energy, l.color = size, energy, srgb(color)[:3]
        if size_y:
            l.shape, l.size_y = "RECTANGLE", size_y
        l.spread = math.radians(spread)
        o = bpy.data.objects.new("area", l)
        bpy.context.scene.collection.objects.link(o)
        o.location = self.W(*loc)
        o.rotation_euler = (self.W(*target) - o.location).to_track_quat("-Z", "Y").to_euler()
        self.lights.append(o)
        return o

    def monitor(self, x, energy, color, catch=0.16):
        """ノートPCの画面の光。大きいまま目に映ると白目が光るので、映り込みは小さな矩形だけにする。"""
        o = self.area((x, -0.85, -0.22), (0, 0, -0.1), 0.55, energy, color, size_y=0.32)
        o.visible_glossy = False
        c = self.area((x + 0.05, -0.80, 0.02), (0, 0, 0), 0.085, catch, color, size_y=0.05)
        c.visible_diffuse = False
        return o

    def point(self, loc, energy, color="#ffffff", size=0.05):
        l = bpy.data.lights.new("point", "POINT")
        l.energy, l.color, l.shadow_soft_size = energy, srgb(color)[:3], size
        o = bpy.data.objects.new("point", l)
        bpy.context.scene.collection.objects.link(o)
        o.location = self.W(*loc)
        self.lights.append(o)
        return o

    def shell(self, depth, wall, floor, ceil=None, width=5.0, front=-1.6, side=None, back_opening=None):
        """床・天井・壁。back_opening=(x0,x1,z0,z1) で奥の壁に穴をあける。"""
        t = 0.1
        ym, L = (depth + front) / 2, depth - front
        self.box((0, ym, FLOOR - t / 2), (width, L, t), floor, 0)
        self.box((0, ym, CEIL + t / 2), (width, L, t), ceil or wall, 0)
        for s in (-1, 1):
            self.box((s * (width / 2 + t / 2), ym, (FLOOR + CEIL) / 2), (t, L, CEIL - FLOOR), side or wall, 0)
        if back_opening is None:
            self.box((0, depth + t / 2, (FLOOR + CEIL) / 2), (width, t, CEIL - FLOOR), wall, 0)
        else:
            x0, x1, z0, z1 = back_opening
            w = width / 2
            H = CEIL - FLOOR
            self.box(((-w + x0) / 2, depth + t / 2, (FLOOR + CEIL) / 2), (x0 + w, t, H), wall, 0)
            self.box(((w + x1) / 2, depth + t / 2, (FLOOR + CEIL) / 2), (w - x1, t, H), wall, 0)
            if z0 > FLOOR:
                self.box(((x0 + x1) / 2, depth + t / 2, (FLOOR + z0) / 2), (x1 - x0, t, z0 - FLOOR), wall, 0)
            self.box(((x0 + x1) / 2, depth + t / 2, (z1 + CEIL) / 2), (x1 - x0, t, CEIL - z1), wall, 0)


def image_mat(path, rough=0.5, emission=0.0, crop=None):
    n = Nodes("image")
    t = n.tex(mats.image(path))
    if emission:
        return n.done(n.add("ShaderNodeEmission", ins={"Color": t.outputs[0], "Strength": emission}).outputs[0])
    return n.done(n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": t.outputs[0], "Roughness": rough, "Specular IOR Level": 0.3}).outputs[0])


def wallpaper(name, color, scale=260, strength=0.25):
    """ビニールクロス。細かい凹凸のある壁紙。"""
    n = Nodes(name)
    col = n.mix(srgb(color), n.mix(srgb(color), (0, 0, 0, 1), 0.10), n.noise(1.6, 3).outputs[0])
    h = n.math("ADD", n.noise(scale, 3, 0.7).outputs[0], n.math("MULTIPLY", n.noise(scale * 0.28, 2).outputs[0], 0.5))
    b = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": col, "Roughness": 0.78, "Normal": n.bump(h, strength, 0.0022), "Specular IOR Level": 0.25})
    return n.done(b.outputs[0])


def wood(name, dark, light, scale=1.0, rough=0.45, axis="X", coat=0.1):
    """木目。axis の向きに伸ばしたノイズ。"""
    n = Nodes(name)
    tc = n.add("ShaderNodeTexCoord").outputs["Object"]
    info = n.add("ShaderNodeObjectInfo").outputs["Random"]
    st = {"X": (1.2, 22, 22), "Y": (22, 1.2, 22), "Z": (22, 22, 1.2)}[axis]
    off = n.add("ShaderNodeVectorMath", operation="ADD", ins={0: tc, 1: n.add("ShaderNodeCombineXYZ", ins={0: n.math("MULTIPLY", info, 31.0), 1: n.math("MULTIPLY", info, 17.0), 2: n.math("MULTIPLY", info, 23.0)}).outputs[0]})
    mp = n.add("ShaderNodeMapping", ins={"Vector": off.outputs[0], "Scale": tuple(s * scale for s in st)})
    a = n.noise(1.0, 7, 0.62, distortion=1.4, vec=mp.outputs[0]).outputs[0]
    f = n.noise(7.0, 4, 0.7, vec=mp.outputs[0]).outputs[0]
    m = n.math("ADD", n.math("MULTIPLY", a, 0.8), n.math("MULTIPLY", f, 0.2))
    col = n.ramp(m, [(0.34, srgb(dark)), (0.52, srgb(light)), (0.66, srgb(dark))])
    col = n.mix(col, (0, 0, 0, 1), n.math("MULTIPLY", info, 0.18))
    b = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": col, "Roughness": n.math("ADD", rough - 0.08, n.math("MULTIPLY", f, 0.16)), "Normal": n.bump(f, 0.12, 0.0012), "Coat Weight": coat, "Coat Roughness": 0.3})
    return n.done(b.outputs[0])


def fabric(name, color, color2=None, scale=420, strength=0.5, translucent=0.0, sheen=0.2):
    n = Nodes(name)
    col = n.mix(srgb(color), srgb(color2 or color), n.noise(scale * 0.4, 4, 0.7).outputs[0])
    nor = n.bump(n.noise(scale, 2, 0.7).outputs[0], strength, 0.002)
    b = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": col, "Roughness": 0.92, "Normal": nor, "Sheen Weight": sheen, "Specular IOR Level": 0.15})
    if not translucent:
        return n.done(b.outputs[0])
    tr = n.add("ShaderNodeBsdfTranslucent", ins={"Color": col, "Normal": nor})
    return n.done(n.add("ShaderNodeMixShader", ins={0: translucent, 1: b.outputs[0], 2: tr.outputs[0]}).outputs[0])


def glass(name="glass"):
    n = Nodes(name)
    fr = n.add("ShaderNodeFresnel", ins={"IOR": 1.45})
    mx = n.add("ShaderNodeMixShader", ins={0: fr.outputs[0], 1: n.add("ShaderNodeBsdfTransparent").outputs[0], 2: n.add("ShaderNodeBsdfGlossy", ins={"Roughness": 0.01}).outputs[0]})
    return n.done(mx.outputs[0])


def emit(name, color, strength):
    n = Nodes(name)
    return n.done(n.add("ShaderNodeEmission", ins={"Color": srgb(color), "Strength": strength}).outputs[0])


# ---------- 本棚 ----------
def spine_box(room, x, w, h, d, y_front, z, mat, cell, n, lean=0.0):
    """背表紙つきの本。cell=背の画像の何番目か"""
    V = np.array([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h), (-w / 2, d, 0), (w / 2, d, 0), (w / 2, d, h), (-w / 2, d, h)])
    u0, u1 = cell / n + 0.002 / n, (cell + 1) / n - 0.002 / n
    e = (u0 + u1) / 2
    UV = np.array([(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0), (e, 0.02), (e, 0.025)])
    F = [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7), (5, 4, 7, 6)]
    FU = [[0, 1, 2, 3], [1, 1, 2, 2], [0, 0, 3, 3], [4, 4, 5, 5], [4, 4, 5, 5]]
    ob = mesh_object("book", V, F, FU, UV, mat, smooth=False)
    ob.location = room.W(x, y_front, z)
    ob.rotation_euler[1] = lean
    return room._reg(ob)


def bookshelf(room, x0, x1, y, zs, cols, mat, depth=0.27, seed=3, back=None, dense=1.0, files=()):
    """zs=棚板の高さの列(下から)。y は棚の正面。"""
    rnd = random.Random(seed)
    t = 0.022
    H = zs[-1] - zs[0]
    zc = (zs[0] + zs[-1]) / 2
    books = image_mat(os.path.join(PICT, "spines.jpg"), 0.55)
    binder = image_mat(os.path.join(PICT, "binders.jpg"), 0.45)
    room.box(((x0 + x1) / 2, y + depth, zc), (x1 - x0, 0.01, H), back or mat, 0)
    xs = np.linspace(x0, x1, cols + 1)
    for x in xs:
        room.box((x, y + depth / 2, zc), (t, depth, H + t), mat, 0.0015)
    for z in zs:
        room.box(((x0 + x1) / 2, y + depth / 2, z), (x1 - x0, depth - 0.004, t), mat, 0.0015)
    for r in range(len(zs) - 1):
        gap = zs[r + 1] - zs[r] - t
        for c in range(cols):
            a, b = xs[c] + t / 2 + 0.004, xs[c + 1] - t / 2 - 0.004
            x = a
            z = zs[r] + t / 2
            if (r, c) in files:
                k = rnd.randint(0, 3)
                while x + 0.052 < b - 0.08:
                    spine_box(room, x + 0.026, 0.050, min(0.305, gap - 0.01), 0.235, y + 0.012, z, binder, k % 16, 16)
                    k += 1
                    x += 0.0525
                continue
            stop = b - rnd.choice([0.0, 0.0, 0.06, 0.18]) / dense
            base = rnd.uniform(0.18, 0.235)
            left = rnd.randint(4, 9)
            while x < stop - 0.045:
                if left == 0:
                    base, left = rnd.uniform(0.178, 0.245), rnd.randint(3, 9)
                w = rnd.choice([0.012, 0.016, 0.018, 0.022, 0.026, 0.032, 0.038])
                h = min(base + rnd.uniform(-0.006, 0.006), gap - 0.012)
                spine_box(room, x + w / 2, w, h, rnd.uniform(0.13, 0.17), y + 0.02 + rnd.uniform(0, 0.014), z, books, rnd.randrange(64), 64)
                x += w + 0.0008
                left -= 1
            if stop < b - 0.04 and rnd.random() < 0.8:      # 倒れた1冊
                h = min(0.20, gap - 0.02)
                spine_box(room, x + 0.016, 0.018, h, 0.14, y + 0.022, z + 0.002, books, rnd.randrange(64), 64, lean=-0.16)


# ---------- 植物 ----------
def leaf_mesh(L, w, curl, fold=0.35, nu=14, nv=7):
    """先の尖った楕円の葉。根元が原点、+x へ伸び、+z が表。curl>0 で先が垂れる。"""
    V, F = [], []
    for i in range(nu):
        t = i / (nu - 1)
        half = w / 2 * (math.sin(math.pi * min(1, t * 0.97 + 0.02)) ** 0.75) * (1.12 - 0.35 * t)
        ang = -curl * t * t
        x, z = L * (math.sin(curl * t) / curl if abs(curl) > 1e-3 else t), -L * ((1 - math.cos(curl * t)) / curl if abs(curl) > 1e-3 else 0)
        for j in range(nv):
            s = j / (nv - 1) * 2 - 1
            up = abs(s) * half * fold + 0.004 * math.sin(t * 19 + s * 2) * abs(s)
            V.append((x - math.sin(ang) * up * 0, s * half, z + up))
    for i in range(nu - 1):
        for j in range(nv - 1):
            F.append([i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1])
    return np.array(V), F


def plant(room, c, pot_h=0.26, height=0.95, w=0.0, name="plant", seed=5):
    """鉢植え。w=0 で青々、w=1 で枯れる。葉の並びは w によらず同じ。"""
    rng = np.random.default_rng(seed)
    x, y, z = c
    pot = mats.plain("pot", "#d8d4cb", rough=0.55, bump=(60, 0.15, 0.002))
    soil = mats.plain("soil", "#33261c", rough=1.0, bump=(90, 0.9, 0.01))
    room.lathe((x, y, z), [(0.0, 0), (0.095, 0), (0.118, pot_h * 0.5), (0.135, pot_h), (0.127, pot_h), (0.122, pot_h - 0.03), (0.0, pot_h - 0.03)], pot, name=name)
    room.lathe((x, y, z), [(0.122, pot_h - 0.032), (0.05, pot_h - 0.026), (0.0, pot_h - 0.024)], soil, name=name)
    lerp = lambda a, b, t: a + (b - a) * t
    stemc = mats.plain("stem", "#6b6a45" if w < 0.5 else "#6a5436", rough=0.8, bump=(120, 0.4, 0.002))
    cols = []
    for k in range(4):
        n = Nodes(f"leaf{k}")
        g = [np.array(srgb(q)) for q in (["#2f5a2c", "#8c8a35", "#7a5a30", "#4d3823"])]
        g2 = [np.array(srgb(q)) for q in (["#4a7d3a", "#b5a345", "#94713e", "#5f4830"])]
        ww = min(1.0, max(0.0, w * 1.12 + (k - 1.5) * 0.10 * min(1, w * 4)))
        p = ww * 3
        i = min(2, int(p))
        a, b = lerp(g[i], g[i + 1], p - i), lerp(g2[i], g2[i + 1], p - i)
        col = n.mix(tuple(a), tuple(b), n.noise(28, 4, 0.6).outputs[0])
        if w > 0.05:   # 縁から茶色くなる
            col = n.mix(col, srgb("#5b3f22"), n.math("MULTIPLY", n.ramp(n.noise(16, 4, 0.65).outputs[0], [(0.62 - 0.30 * ww, (0, 0, 0)), (0.72 - 0.24 * ww, (1, 1, 1))]), min(1.0, ww * 1.5)))
        bs = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": col, "Roughness": lerp(0.38, 0.85, ww), "Normal": n.bump(n.noise(70, 3).outputs[0], lerp(0.15, 0.8, ww), 0.004), "Specular IOR Level": lerp(0.45, 0.1, ww)})
        tr = n.add("ShaderNodeBsdfTranslucent", ins={"Color": n.mix(col, srgb("#b7c94a"), 0.35 * (1 - ww))})
        cols.append(n.done(n.add("ShaderNodeMixShader", ins={0: 0.28, 1: bs.outputs[0], 2: tr.outputs[0]}).outputs[0]))
    for s in range(5):
        a0 = s * 2 * math.pi / 5 + rng.uniform(-0.3, 0.3)
        H = height * rng.uniform(0.62, 1.0)
        lean = rng.uniform(0.05, 0.16)
        base = np.array([x + 0.035 * math.cos(a0), y + 0.035 * math.sin(a0), z + pot_h - 0.03])
        sag = w * 0.35 * lean / 0.1
        pts = []
        for i in range(12):
            t = i / 11
            r = lean * t ** 1.5 + 0.10 * sag * t ** 3
            pts.append(base + np.array([math.cos(a0) * r, math.sin(a0) * r, H * (t - 0.10 * sag * t ** 4)]))
        cu = bpy.data.curves.new("stem", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", 0.0055, 4
        sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1)
        for k, (q, p) in enumerate(zip(sp.points, pts)):
            q.co = (*room.W(*p), 1); q.radius = 1 - 0.6 * k / 11
        sp.use_endpoint_u = True
        cu.materials.append(stemc)
        ob = bpy.data.objects.new("stem", cu); bpy.context.scene.collection.objects.link(ob); room._reg(ob, name)
        n = 11
        for i in range(n):
            t = 0.22 + 0.78 * i / (n - 1)
            az = a0 + i * 2.4 + rng.uniform(-0.3, 0.3)
            L = rng.uniform(0.13, 0.185) * (1.0 - 0.25 * (i == n - 1))
            wd = L * rng.uniform(0.40, 0.48)
            el0 = math.radians(rng.uniform(18, 48) + 18 * (t - 0.5))
            order, mi, r1, r2 = rng.random(), int(rng.integers(4)), rng.uniform(0.8, 1.2), rng.uniform(-0.4, 0.4)
            if order < (w - 0.45) * 0.75:    # 落ちた葉
                continue
            ww = min(1.0, w * r1)
            el = lerp(el0, math.radians(-78), ww ** 0.9)
            V, F = leaf_mesh(L * lerp(1, 0.86, ww), wd * lerp(1, 0.55, ww), lerp(0.75, 1.9, ww), lerp(0.30, 1.1, ww))
            V = V + [0.02, 0, 0]
            ce, se, ca, sa = math.cos(el), math.sin(el), math.cos(az), math.sin(az)
            tw = r2 * (1 + 1.5 * ww)
            V = V @ np.array([[1, 0, 0], [0, math.cos(tw), math.sin(tw)], [0, -math.sin(tw), math.cos(tw)]])
            V = V @ np.array([[ce, 0, se], [0, 1, 0], [-se, 0, ce]])
            V = V @ np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]])
            k = t * 11
            j = min(10, int(k))
            p = pts[j] + (pts[j + 1] - pts[j]) * (k - j)
            ob = mesh_object("leaf", V, F, material=cols[mi], subdiv=1)
            ob.location = room.W(*p)
            room._reg(ob, name)


def chair(room, color="#1f2126", top=-0.06, w=0.47, y=0.17):
    """事務椅子の背"""
    m = fabric("chair", color, scale=700, strength=0.3)
    ob = room.box((0, y, top - 0.33), (w, 0.07, 0.66), m, 0.05)
    ob.modifiers["b"].width, ob.modifiers["b"].segments = 0.032, 6
    return ob


# ---------- 部屋 ----------
def study(room, **_):
    """田中: 書斎。壁いっぱいの本棚。"""
    wd = wood("walnut", "#2c1b12", "#5a3a26", 1.0, 0.42)
    room.shell(1.62, wallpaper("wall", "#d9d2c4"), wood("floor", "#4b3424", "#7a5638", 1.0, 0.35, axis="Y"))
    zs = [-1.10, -0.76, -0.42, -0.08, 0.26, 0.60, 0.94]
    bookshelf(room, -1.46, 1.46, 1.33, zs, 4, wd, back=wood("back", "#24160f", "#3f2819", 1.0, 0.6), files=((4, 0), (3, 3), (5, 1)), seed=8)
    chair(room, top=-0.13)
    room.area((-0.75, -0.75, 0.95), (0, 0.1, -0.1), 1.1, 30, "#ffeacd")
    room.area((0.5, 0.55, 1.22), (0.3, 1.5, -0.2), 0.8, 26, "#ffdfb5")
    room.monitor(0.10, 3.0, "#d9e6ff")
    return dict(cam=dict(dist=0.72, height=0.05), world=("#a3978a", 0.16))


def living(room, wither=0.0, **_):
    """佐藤: 居間。昼の自然光。植物とポスター。"""
    wall = wallpaper("wall", "#e9e6df")
    room.shell(2.15, wall, wood("floor", "#8d6a48", "#b98f65", 1.0, 0.35), width=5.4)
    room.box((0, 2.14, FLOOR + 0.04), (5.4, 0.02, 0.08), mats.plain("base", "#f0eee8", rough=0.5), 0.002)
    fr = wood("oak", "#a67f55", "#c9a274", 1.0, 0.5)
    px, pz, pw, ph = -0.66, 0.47, 0.52, 0.73
    for c, s in (((px, 2.135, pz + ph / 2), (pw + 0.024, 0.026, 0.018)), ((px, 2.135, pz - ph / 2), (pw + 0.024, 0.026, 0.018)), ((px - pw / 2, 2.135, pz), (0.018, 0.026, ph)), ((px + pw / 2, 2.135, pz), (0.018, 0.026, ph))):
        room.box(c, s, fr, 0.002)
    room.image((px, 2.138, pz), pw, ph, os.path.join(PICT, "poster.jpg"), 0.35)
    sofa = fabric("sofa", "#6f7680", "#7d858f", 300, 0.6)
    for c, s in (((-1.05, 2.00, -0.52), (2.2, 0.22, 0.62)), ((-1.0, 1.62, -0.78), (2.3, 0.72, 0.30)), ((-2.15, 1.66, -0.60), (0.22, 0.80, 0.46)), ((0.10, 1.74, -0.60), (0.20, 0.66, 0.46))):
        o = room.box(c, s, sofa, 0.05)
        o.modifiers["b"].width, o.modifiers["b"].segments = 0.055, 6
    cu = room.box((-0.52, 1.74, -0.36), (0.44, 0.15, 0.42), fabric("cushion", "#c08a3e", "#cf9b4e", 350, 0.7), 0.06, rot=0.15)
    cu.modifiers["b"].width, cu.modifiers["b"].segments = 0.07, 6
    plant(room, (0.52, 1.50, -0.80), height=0.98, w=wither)
    room.box((0.52, 1.50, -0.99), (0.36, 0.36, 0.38), fr, 0.006)
    lampm = mats.plain("lamp", "#2b2b2d", rough=0.4, metal=0.6)
    room.rod((1.55, 1.85, FLOOR), (1.55, 1.85, 0.42), 0.011, lampm)
    room.lathe((1.55, 1.85, 0.36), [(0.19, 0), (0.13, 0.27)], fabric("shade", "#f2e3c6", translucent=0.6))
    room.point((1.55, 1.85, 0.48), 7, "#ffc98a", 0.04)
    room.area((-2.3, 0.1, 0.35), (0, 0.6, -0.2), 1.5, 62, "#e6efff", size_y=1.5)
    room.area((0.4, -0.3, 1.2), (0.1, 0.4, -0.4), 1.0, 8, "#fff1dd")
    room.monitor(0.30, 3.2, "#dfe9ff")
    return dict(cam=dict(dist=0.67, height=0.06), world=("#aab4c4", 0.20))


def window(room, night=0.0, **_):
    """鈴木: 窓辺。"""
    wall = wallpaper("wall", "#e4e2dd")
    x0, x1, z0, z1 = 0.16, 1.22, -0.34, 0.92
    room.shell(1.42, wall, wood("floor", "#a5825c", "#c9a478", 1.0, 0.35), width=5.0, back_opening=(x0, x1, z0, z1))
    al = mats.plain("sash", "#d4d6d8" if night < 0.5 else "#d4d6d8", rough=0.35, metal=0.35)
    y = 1.47
    xm = (x0 + x1) / 2
    for c, s in (((xm, y, z0 + 0.02), (x1 - x0, 0.06, 0.04)), ((xm, y, z1 - 0.02), (x1 - x0, 0.06, 0.04)), ((x0 + 0.02, y, (z0 + z1) / 2), (0.04, 0.06, z1 - z0)), ((x1 - 0.02, y, (z0 + z1) / 2), (0.04, 0.06, z1 - z0)), ((xm, y + 0.01, (z0 + z1) / 2), (0.045, 0.05, z1 - z0))):
        room.box(c, s, al, 0.003)
    room.box((xm, 1.51, (z0 + z1) / 2), (x1 - x0, 0.004, z1 - z0), glass(), 0)
    trim = mats.plain("trim", "#efece5", rough=0.45)
    sill = wood("sill", "#b08a5e", "#d0ab7d", 1.0, 0.45)
    room.box((xm, 1.37, z0 - 0.012), (x1 - x0 + 0.10, 0.20, 0.026), sill, 0.003)
    for sx in (x0 - 0.025, x1 + 0.025):
        room.box((sx, 1.412, (z0 + z1) / 2), (0.05, 0.02, z1 - z0 + 0.05), trim, 0.002)
    room.box((xm, 1.412, z1 + 0.025), (x1 - x0 + 0.1, 0.02, 0.05), trim, 0.002)
    # ブラインドは上に少しだけ下ろす
    sl = mats.plain("slat", "#f1efe9", rough=0.4)
    room.box((xm, 1.395, z1 - 0.02), (x1 - x0 - 0.02, 0.035, 0.035), sl, 0.003)
    for i in range(11):
        o = room.box((xm, 1.395, z1 - 0.055 - 0.021 * i), (x1 - x0 - 0.03, 0.025, 0.0012), sl, 0)
        o.rotation_euler[0] = math.radians(28)
    for sx in (x0 + 0.16, x1 - 0.16):
        room.rod((sx, 1.383, z1 - 0.03), (sx, 1.383, z1 - 0.29), 0.0011, sl)
    room.box((xm, 1.395, z1 - 0.295), (x1 - x0 - 0.03, 0.022, 0.014), sl, 0.003)
    # 窓の外
    d = 14.0
    room.image((1.6, d, 1.5), 21, 14.4, os.path.join(PICT, "outside_night.jpg" if night > 0.5 else "outside_day.jpg"), emission=1.1 if night > 0.5 else 5.2)
    # 窓台のサボテンとマグ
    terr = mats.plain("terracotta", "#a9603f", rough=0.8, bump=(80, 0.3, 0.002))
    cx, cz = 0.52, z0 + 0.001
    room.lathe((cx, 1.35, cz), [(0, 0), (0.030, 0), (0.040, 0.062), (0.044, 0.062), (0.044, 0.074), (0.037, 0.074), (0.036, 0.066), (0, 0.066)], terr)
    gr = mats.plain("cactus", "#3f6b3c", rough=0.6, color2="#5a8a50", scale=40)
    a = np.linspace(0, 2 * math.pi, 96, endpoint=False)
    V, F = [], []
    for i in range(26):
        t = i / 25
        r = 0.030 * (math.sin(math.pi * (0.10 + 0.90 * t)) ** 0.55 if t < 0.999 else 0) + 0.0005
        rr = r * (1 + 0.13 * np.cos(a * 12))
        V.append(np.stack([rr * np.cos(a), rr * np.sin(a), np.full(96, 0.062 + 0.105 * t)], 1))
    V = np.concatenate(V)
    for i in range(25):
        for k in range(96):
            l = (k + 1) % 96
            F.append([i * 96 + k, i * 96 + l, (i + 1) * 96 + l, (i + 1) * 96 + k])
    ob = mesh_object("cactus", V, F, material=gr); ob.location = room.W(cx, 1.35, cz); room._reg(ob)
    mug = mats.plain("mug", "#e8e4da", rough=0.25, coat=0.5)
    room.lathe((0.74, 1.34, cz), [(0, 0), (0.036, 0), (0.039, 0.006), (0.040, 0.090), (0.037, 0.090), (0.035, 0.008), (0, 0.006)], mug)
    # カーテン(左に寄せて束ねる)
    room.curtain(-0.12, 0.17, 1.33, -1.1, 1.05, fabric("curtain", "#8d9a8f", "#9aa79b", 500, 0.5, translucent=0.25), folds=7, depth=0.028)
    room.curtain(1.21, 1.50, 1.33, -1.1, 1.05, fabric("curtain2", "#8d9a8f", "#9aa79b", 500, 0.5, translucent=0.25), folds=7, depth=0.028, seed=2)
    rail = mats.plain("rail", "#d9d7d1", rough=0.4, metal=0.5)
    room.rod((-0.2, 1.33, 1.07), (1.6, 1.33, 1.07), 0.010, rail)
    # 左の壁に小さな額
    room.box((-0.72, 1.41, 0.36), (0.30, 0.02, 0.24), mats.plain("frame", "#ffffff", rough=0.4), 0.003)
    room.image((-0.72, 1.398, 0.36), 0.25, 0.19, os.path.join(PICT, "photo1.jpg"), 0.3)
    k = 1 - night
    room.area((xm, 1.30, 0.35), (0.0, -0.4, -0.2), 0.95, 16 * k + 0.25 * night, "#eaf2ff" if night < 0.5 else "#7f9cff", size_y=1.1)
    room.area((-0.8, -0.8, 0.95), (0.0, 0.1, -0.2), 1.2, 22 * k + 11 * night, "#fff6ea" if night < 0.5 else "#ffe3c0")
    room.monitor(0.0, 2.4, "#dbe7ff")
    return dict(cam=dict(dist=0.73, height=0.04), world=("#b9c4d4" if night < 0.5 else "#20283c", 0.26 * k + 0.05 * night))


DOOR = dict(x0=0.27, x1=1.05, z1=0.82, y=1.72)


def door(room, **_):
    """高橋: 奥のドアが開いていて、暗い廊下が見える。"""
    wall = wallpaper("wall", "#e0dcd3")
    o = DOOR
    room.shell(o["y"], wall, wood("floor", "#6b4a31", "#936a48", 1.0, 0.33), width=5.0, back_opening=(o["x0"], o["x1"], FLOOR, o["z1"]))
    tr = wood("trim", "#7b5a3e", "#9a7654", 1.0, 0.45, axis="Z")
    for x in (o["x0"] - 0.018, o["x1"] + 0.018):
        room.box((x, o["y"] + 0.05, (FLOOR + o["z1"] + 0.045) / 2), (0.045, 0.13, o["z1"] - FLOOR + 0.045), tr, 0.003)
    room.box(((o["x0"] + o["x1"]) / 2, o["y"] + 0.05, o["z1"] + 0.0215), (o["x1"] - o["x0"] + 0.004, 0.13, 0.045), tr, 0.002)
    room.box((-1.135, o["y"] - 0.008, FLOOR + 0.035), (2.73, 0.016, 0.07), tr, 0.002)
    hw = wallpaper("hall", "#b4b0a8")
    y0, y1 = o["y"] + 0.1, o["y"] + 1.30
    yc = (y0 + y1) / 2
    room.box((1.0, y1 + 0.05, 0), (5.0, 0.1, 2.5), hw, 0)
    room.box((1.0, yc, 1.15), (5.0, 1.4, 0.1), hw, 0)
    room.box((1.0, yc, FLOOR - 0.05), (5.0, 1.4, 0.1), wood("hfloor", "#4b3424", "#6b4c33", 1.0, 0.3), 0)
    room.box((1.0, y1 - 0.008, FLOOR + 0.035), (5.0, 0.016, 0.07), tr, 0.002)
    room.box((-0.55, yc, 0), (0.1, 1.19, 2.5), hw, 0)
    room.box((3.3, yc, 0), (0.1, 1.19, 2.5), hw, 0)
    leaf = wood("leaf", "#8a6444", "#ad8259", 1.0, 0.42, axis="Z")
    w = o["x1"] - o["x0"] - 0.01
    th = math.radians(80)
    hinge = (o["x1"] - 0.006, o["y"] + 0.11)
    cx, cy = hinge[0] - math.cos(th) * w / 2, hinge[1] + math.sin(th) * w / 2
    room.box((cx, cy, (FLOOR + o["z1"]) / 2), (w, 0.036, o["z1"] - FLOOR - 0.012), leaf, 0.002, rot=-th)
    kx, ky = hinge[0] - math.cos(th) * (w - 0.07), hinge[1] + math.sin(th) * (w - 0.07)
    met = mats.plain("knob", "#b8b4aa", rough=0.25, metal=1.0)
    nx, ny = -math.sin(th), -math.cos(th)
    room.rod((kx, ky, -0.20), (kx + nx * 0.055, ky + ny * 0.055, -0.20), 0.009, met)
    room.rod((kx + nx * 0.055, ky + ny * 0.055, -0.20), (kx + nx * 0.055 + 0.10 * math.cos(th), ky + ny * 0.055 - 0.10 * math.sin(th), -0.20), 0.008, met)
    room.image((-0.60, o["y"] - 0.006, 0.30), 0.37, 0.51, os.path.join(PICT, "calendar.jpg"), 0.6)
    room.box((-0.60, o["y"] - 0.007, 0.565), (0.37, 0.010, 0.016), mats.plain("clip", "#c9c9c9", rough=0.3, metal=0.8), 0.002)
    room.box((0.155, o["y"] - 0.004, -0.02), (0.070, 0.010, 0.12), mats.plain("switch", "#f3f1ec", rough=0.35), 0.003)
    room.area((-0.75, -0.80, 0.95), (0, 0.1, -0.1), 1.0, 27, "#fff3e0")
    room.area((-0.7, 0.5, 1.21), (-0.5, 1.2, -0.4), 0.8, 15, "#fff1dc")
    room.monitor(0.28, 2.6, "#d9e6ff")
    room.area((2.7, yc - 0.1, 0.6), (0.7, y1, 0.0), 0.5, 2.6, "#93a9cf")      # 廊下の奥からの薄明かり
    return dict(cam=dict(dist=0.66, height=-0.035, aim=-0.035), world=("#a8a298", 0.07))


# 人影の立ち位置。0=廊下の奥(ドアの陰に半分隠れる) … 最後は部屋の中、すぐ後ろ。(x, y, 向き, かがみ具合)
FIGURE = [(0.93, 2.82, 15, 0), (0.63, 2.62, 6, 0), (0.60, 2.25, 4, 0), (0.57, 1.80, 0, 0), (0.42, 1.28, -3, 0), (0.30, 1.08, -6, 1)]


def shelf(room, **_):
    """渡辺: 壁の飾り棚と写真立て。"""
    room.shell(1.55, wallpaper("wall", "#d3c8ba"), wood("floor", "#7a5638", "#a27a55", 1.0, 0.35), width=5.0)
    wd = wood("shelf", "#5d3d28", "#835b3d", 1.0, 0.42)
    zA, zB = -0.03, 0.315
    for z, a, b in ((zA, -1.22, 1.22), (zB, -1.22, 1.22)):
        room.box(((a + b) / 2, 1.45, z), (b - a, 0.20, 0.026), wd, 0.002)
        for x in (a + 0.18, b - 0.18, a + 0.62, b - 0.62):
            room.box((x, 1.52, z - 0.05), (0.018, 0.05, 0.075), mats.plain("bracket", "#2a2a2c", rough=0.5, metal=0.7), 0.002)
    def frame(x, z, w, h, k, color, rot=0.0):
        t = 0.016
        m = mats.plain("frame", color, rough=0.4) if color.startswith("#") else wd
        y = 1.44
        room.box((x, y, z + 0.013 + h / 2), (w, 0.014, h), m, 0.002, rot=rot)
        room.image((x + math.sin(rot) * 0.0085, y - math.cos(rot) * 0.0085, z + 0.013 + h / 2), w - 2 * t, h - 2 * t, os.path.join(PICT, f"photo{k}.jpg"), 0.15, rot=rot)
    frame(-0.62, zA, 0.235, 0.18, 0, "#f3efe6", 0.10)
    frame(-0.92, zA, 0.15, 0.20, 3, "wood", -0.06)
    frame(0.60, zB, 0.20, 0.155, 2, "wood", -0.10)
    frame(0.90, zA, 0.235, 0.18, 1, "#2b2b2d", -0.08)
    # 花瓶とドライフラワー
    vase = mats.plain("vase", "#6d7f86", rough=0.35, coat=0.3, bump=(40, 0.2, 0.002))
    room.lathe((0.50, 1.44, zA + 0.013), [(0, 0), (0.034, 0), (0.052, 0.05), (0.046, 0.10), (0.020, 0.145), (0.023, 0.160), (0.018, 0.160), (0.016, 0.14), (0, 0.14)], vase)
    rng = np.random.default_rng(3)
    st = mats.plain("dry", "#9a7f56", rough=0.9)
    fl = mats.plain("dryflower", "#c8a982", rough=0.95, color2="#a8785c", scale=60)
    for i in range(13):
        a = rng.uniform(0, 6.28); r = rng.uniform(0.015, 0.085); h = rng.uniform(0.12, 0.215)
        tip = (0.50 + r * math.cos(a), 1.44 + 0.5 * r * math.sin(a), zA + 0.16 + h)
        room.rod((0.50, 1.44, zA + 0.13), tip, 0.0011, st)
        for q in range(5):
            s = rng.uniform(0.005, 0.010)
            room.lathe((tip[0] + rng.uniform(-0.010, 0.010), tip[1] + rng.uniform(-0.01, 0.01), tip[2] - 0.006 * q), [(0, -s), (s * 0.8, -s * 0.5), (s, 0), (s * 0.8, s * 0.5), (0, s)], fl, seg=8)
    # 本を数冊と小箱
    books = image_mat(os.path.join(PICT, "spines.jpg"), 0.55)
    x = -0.78
    rnd = random.Random(12)
    for i in range(11):
        w = rnd.choice([0.014, 0.018, 0.022, 0.027])
        spine_box(room, x + w / 2, w, rnd.uniform(0.175, 0.215), 0.13, 1.375, zB + 0.013, books, rnd.randrange(64), 64)
        x += w + 0.0008
    room.box((-1.02, 1.44, zB + 0.063), (0.15, 0.13, 0.10), mats.plain("case", "#8c9a93", rough=0.6), 0.004)
    room.lathe((-0.40, 1.43, zA + 0.013), [(0, 0), (0.036, 0), (0.040, 0.05), (0.040, 0.085), (0.036, 0.085), (0.034, 0.07), (0, 0.07)], mats.plain("candle", "#efe7d8", rough=0.6))
    room.lathe((0.80, 1.44, zB + 0.013), [(0, 0), (0.045, 0), (0.062, 0.035), (0.066, 0.06), (0.062, 0.06), (0.045, 0.012), (0, 0.010)], mats.plain("bowl", "#b9a58a", rough=0.4, coat=0.3))
    room.area((1.0, -0.75, 0.90), (0, 0.1, -0.1), 1.0, 28, "#fff0dc")
    room.area((-0.6, 0.35, 1.22), (-0.4, 1.4, -0.1), 0.8, 17, "#ffe3c2")
    room.monitor(-0.15, 2.6, "#dbe7ff")
    return dict(cam=dict(dist=0.76, height=0.03), world=("#b0a494", 0.16))


def dark(room, **_):
    """あなた: 夜の部屋。明かりは画面だけ。"""
    room.shell(1.75, wallpaper("wall", "#8f8d8a"), wood("floor", "#4b3424", "#6b4c33", 1.0, 0.4), width=4.6)
    room.curtain(0.335, 1.75, 1.60, FLOOR + 0.02, 1.02, fabric("curtain", "#48505e", "#525b6a", 500, 0.5, translucent=0.10), folds=16, depth=0.034)
    room.curtain(-0.98, 0.315, 1.60, FLOOR + 0.02, 1.02, fabric("curtain", "#48505e", "#525b6a", 500, 0.5, translucent=0.10), folds=15, depth=0.034, seed=4)
    room.rod((-1.1, 1.60, 1.05), (1.7, 1.60, 1.05), 0.011, mats.plain("rail", "#55585e", rough=0.4, metal=0.5))
    # カーテンのすき間から入る街の明かり
    room.box((0.325, 1.70, 0.0), (0.032, 0.01, 2.0), emit("gap", "#ffb56b", 0.9), 0)
    # 左: 低い棚と小さなLED
    bk = mats.plain("rack", "#2a2c31", rough=0.5)
    room.box((-1.35, 1.48, -0.55), (0.62, 0.34, 1.20), bk, 0.004)
    room.box((-1.28, 1.44, 0.10), (0.20, 0.13, 0.035), mats.plain("router", "#1a1b1e", rough=0.35), 0.004)
    room.box((-1.32, 1.373, 0.10), (0.006, 0.002, 0.004), emit("led", "#57ff8a", 9), 0)
    chair(room, "#17181b", top=-0.12)
    room.monitor(0.06, 7.6, "#c3d6ff", catch=0.30)
    room.area((-1.6, -0.2, 0.9), (0.2, 1.2, -0.2), 0.5, 1.6, "#8fa6d8")
    room.area((1.2, 0.9, 1.1), (0, 0, 0.0), 0.3, 1.0, "#ffb06a")
    return dict(cam=dict(dist=0.69, height=-0.015, aim=-0.045), world=("#1a2238", 0.06))


ROOMS = dict(study=study, living=living, window=window, door=door, shelf=shelf, dark=dark)


def setup_world(color, strength):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = srgb(color), strength


def camera(room, dist=0.70, height=0.045, aim=-0.045, fov=42, shift=0.0):
    """ノートPCの上のカメラ。目より少し上から、少し見下ろす。"""
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle_y = math.radians(fov)
    cam.data.clip_start, cam.data.clip_end = 0.01, 60
    cam.location = room.W(shift, -dist, height)
    cam.rotation_euler = (room.W(shift, 0, aim) - cam.location).to_track_quat("-Z", "Y").to_euler()
    return cam
