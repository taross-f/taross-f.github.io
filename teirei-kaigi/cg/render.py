"""素材を1つレンダリングする。まとめて作るときは build.sh を使う。

  python render.py <仕事> [--out build/render] [--spp 128] [--height 720]

仕事:
  room:<部屋>[:night]   背景だけ(人物は映さず、影だけ落とす)
  chair:<部屋>          人物の影もない、空の椅子(study と dark)。人が消える場面で部屋に重ねる
  who:<人物>[:<変種>]   体と頭を別々に透過で。続けて、まばたき・視線・口の差分
                        変種: back 後ろ姿 / dark 自分の部屋に座る / red 赤い目 / third 額の目
  plant                 佐藤の部屋の植物(枯れ具合ごと)
  figure                高橋の部屋に出る人影(立ち位置ごと)
  anchors               顔の基準点。首振り・首伸び・顔の拡大の中心に使う

書き出した絵の矩形は <仕事>.json に残る(atlas.py が読む)。
"""
import argparse, json, math, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
import cast, human, rooms
from paths import BUILD, CACHE

ROOM_OF = dict(tanaka="study", sato="living", suzuki="window", takahashi="door", watanabe="shelf", self="dark")
OWNER = {v: k for k, v in ROOM_OF.items()}
WIDER = 0.55    # 見開いた目で、普段の開き具合に足す量


def setup(transparent):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    c = sc.cycles
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = A.spp, True, 0.012
    c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
    c.denoising_input_passes, c.denoising_prefilter = "RGB_ALBEDO_NORMAL", "ACCURATE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 7, 4, 3, 6, 32
    c.sample_clamp_indirect = 4
    c.film_transparent_glass = False
    c.seed = 0
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "AgX"
    im = sc.render.image_settings
    im.file_format, im.color_mode, im.color_depth = "PNG", "RGBA", "16"


def scene(who, room, **kw):
    """部屋に人物を座らせて、ノートPC のカメラの位置から撮る"""
    p = cast.Person(who)
    r = rooms.Room(p.eye)
    made = rooms.ROOMS[room](r, **kw)
    rooms.setup_world(*made["world"])
    cam = rooms.camera(r, **made["cam"])
    dof = cam.data.dof
    dof.use_dof, dof.aperture_fstop = True, 10.0
    dof.focus_distance = (Vector(p.eye) - cam.location).length
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    return p, r, cam


def hide(objects):
    for o in objects:
        o.visible_camera = False


def to_px(points):
    """ワールド座標 → 画面の px(左上原点)"""
    bpy.context.view_layer.update()
    sc = bpy.context.scene
    q = np.array([list(world_to_camera_view(sc, sc.camera, Vector(p)))[:2] for p in points])
    return np.stack([q[:, 0] * W, (1 - q[:, 1]) * H], 1)


def around(points, pad):
    """点群を囲む矩形。pad = 左, 上, 右, 下(高さ 720 のときの px)"""
    q, k = to_px(points), H / 720
    even = lambda v, most: int(max(0, min(most, round(v / 2) * 2)))
    (l, t), (r, b) = q.min(0), q.max(0)
    return even(l - pad[0] * k, W), even(t - pad[1] * k, H), even(r + pad[2] * k, W), even(b + pad[3] * k, H)


shots = {}


def shoot(name, rect=None):
    r = bpy.context.scene.render
    r.use_border = r.use_crop_to_border = bool(rect)
    if rect:
        x0, y0, x1, y1 = rect
        e = 0.25   # 端数の切り捨てで1画素欠けるのを防ぐ
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (x0 + e) / W, (x1 + e) / W, (H - y1 + e) / H, (H - y0 + e) / H
    r.filepath = os.path.join(A.out, name + ".png")
    began = time.time()
    bpy.ops.render.render(write_still=True)
    shots[name] = rect or (0, 0, W, H)
    json.dump(shots, open(os.path.join(A.out, A.job.replace(":", "_") + ".json"), "w"))
    print("SHOT", name, rect, f"{time.time() - began:.1f}s", flush=True)


# ---------- 部屋と小物 ----------
def room(name, variant=""):
    p, r, cam = scene(OWNER[name], name, **({"night": 1.0} if variant == "night" else {}))
    hide(p.objects)
    setup(False)
    shoot("room_" + "_".join(filter(None, [name, variant])))


def chair(name):
    p, r, cam = scene(OWNER[name], name)
    for o in p.objects:
        o.hide_render = True
    setup(False)
    k = H / 720
    l, t, r, b = dict(study=(380, 400, 900, 720), dark=(320, 0, 1000, 720))[name]     # 人の影が落ちている範囲
    shoot("chair_" + name, (int(l * k), int(t * k), int(r * k), int(b * k)))


def plant():
    p, r, cam = scene("sato", "living", wither=0.0)
    hide(p.objects)
    setup(False)
    bpy.context.view_layer.update()   # 置いたばかりの物の matrix_world は、ここで初めて決まる
    rect = around([o.matrix_world @ Vector(c) for o in r.named["plant"] for c in o.bound_box], (30, 14, 50, 4))  # 右は、壁に落ちる影の変わる所まで
    for i, w in enumerate((0.0, 0.25, 0.45, 0.65, 0.85, 1.0)):
        for o in r.named.pop("plant"):
            r.objects.remove(o)
            bpy.data.objects.remove(o, do_unlink=True)
        rooms.plant(r, (0.52, 1.50, -0.80), height=0.98, w=w)
        shoot(f"plant_{i}", rect)


def figure():
    p, r, cam = scene("takahashi", "door")
    hide(p.objects)
    setup(False)
    rect = (int(W * 0.52), 0, int(W * 0.86), H)
    for i, (x, y, yaw, bow) in enumerate(rooms.FIGURE):
        root, parts = cast.figure(r.W(x, y, rooms.FLOOR), yaw, bow)
        shoot(f"figure_{i}", rect)
        for o in parts + [root]:
            bpy.data.objects.remove(o, do_unlink=True)
    shoot(f"figure_{len(rooms.FIGURE)}", rect)   # 最後の1枚は、誰もいない廊下


# ---------- 人物 ----------
def person(who, variant=""):
    tag = "_".join(filter(None, [who, variant]))
    if variant == "red":
        cast.CAST[who].update(iris=os.path.join(CACHE, "eyes_red.png"), glow=2.2)
    p, r, cam = scene(who, "dark" if variant == "dark" else ROOM_OF[who])
    hide(r.objects)
    setup(True)
    opened = cast.CAST[who].get("face", {}).get("eye-left-opened-up", 0.15)

    def gaze(target):
        """視線の行き先(両目の中点からの m。x は画面の右が正)"""
        v = cam.location - p.eye
        dx, dz = dict(lens=(0, 0), screen=(0, -0.13), left=(-0.17, -0.16), right=(0.17, -0.12))[target]
        return v.x + dx, v.z + dz, -v.y

    def only(part):
        """body: 頭を映さない / head: 服の形に切り抜いた頭だけ"""
        for o in p.parts + p.strands + p.glasses:
            o.visible_camera = part != "body"
        for o in p.wear.objects:
            o.is_holdout = part == "head"

    def joints(*names):
        return [Vector(human.to_blender(p.hu.joint(n, posed=True)[None])[0]) for n in names if n in p.hu.d.bone_index]

    def face(name, rect, target="screen", expression=None):
        p.rebuild(gaze=gaze(target), expression=expression or {})
        only("head")
        shoot(f"{tag}_{name}", rect)

    def lids(closed=0.0, wider=0.0, sides=("left", "right")):
        ex = {}
        for s in sides:
            ex[f"eye-{s}-closure"], ex[f"eye-{s}-opened-up"] = closed, opened * (1 - closed) + wider
        return ex

    if variant == "third":      # 本人の片目を、閉じた状態から見開くまで。atlas.py が額へ移植する
        rect = around(joints("eye.L"), (46, 34, 46, 32))
        for i, closed in enumerate((1.0, 0.8, 0.62, 0.45, 0.3, 0.15, 0.0)):
            face(i, rect, "lens", lids(closed, sides=("left",)))
        face(7, rect, "lens", lids(wider=WIDER, sides=("left",)))
        return

    if variant == "back":       # 後ろ姿: 人物だけを回す
        c = Vector((p.eye.x, p.eye.y + 0.085, 0))
        turn = Matrix.Translation(c) @ Matrix.Rotation(math.radians(176), 4, "Z") @ Matrix.Translation(-c)
        for o in p.objects:
            o.matrix_world = turn @ o.matrix_world
    else:
        p.rebuild(gaze=gaze("screen"))
    if variant != "red":
        for part in ("body", "head"):
            only(part)
            shoot(f"{tag}_{part}")
    if variant == "back":
        return

    eyes = around(joints("eye.L", "eye.R"), (52, 34, 52, 32))
    if variant == "red":
        face("eye_open", eyes)
    face("eye_half", eyes, expression=lids(0.55))
    if variant != "red":
        face("eye_closed", eyes, expression=lids(1.0))
    if not variant:
        face("eye_left", eyes, "left")
        face("eye_right", eyes, "right")
    face("eye_stare", eyes, "lens", lids(wider=WIDER))
    if who in ("tanaka", "self") and not variant:    # 話すことがあるのは、司会と自分だけ
        mouth = around(joints("oris05", "oris01", "oris07.L", "oris07.R"), (34, 30, 34, 44))
        face("mouth_a", mouth, expression={"mouth-open": 0.17})
        face("mouth_b", mouth, expression={"mouth-open": 0.34, "mouth-retraction": 0.12})
        face("mouth_c", mouth, expression={"mouth-open": 0.22, "mouth-pursing": 0.50})


def anchors():
    out = {}
    for key, who, name in [(w, w, n) for w, n in ROOM_OF.items()] + [("watanabe_dark", "watanabe", "dark")]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        p, r, cam = scene(who, name)
        names = ["eye.L", "eye.R", "special04"]          # special04 はあごの先
        q = to_px([human.to_blender(p.hu.joint(n, posed=True)[None])[0] for n in names])
        out[key] = {n: [round(float(v), 1) for v in xy] for n, xy in zip(names, q)}
    json.dump(out, open(os.path.join(A.out, "anchors.json"), "w"), indent=1)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("job")
    ap.add_argument("--out", default=os.path.join(BUILD, "render"))
    ap.add_argument("--spp", type=int, default=128)
    ap.add_argument("--height", type=int, default=720)
    A = ap.parse_args()
    os.makedirs(A.out, exist_ok=True)
    H, W = A.height, A.height * 16 // 9
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kind, *rest = A.job.split(":")
    dict(room=room, who=person, chair=chair, plant=plant, figure=figure, anchors=anchors)[kind](*rest)
    print("DONE", A.job, flush=True)
