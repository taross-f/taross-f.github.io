"""render.py が書き出した PNG を、ゲームが読む WebP と目録(src/studio/cg/manifest.json)にまとめる。

  python atlas.py [名前,名前,…]      … 人物・部屋・小物の名前。省略すると全部

- 人物は 1 人 1 枚(体・頭・まばたきなどの差分)。部屋は 1 部屋 1 枚。
- 差分は四辺をぼかして、頭の絵にそのまま重ねられるようにする。
- 目録の矩形は [画面上の左, 上, 右, 下, アトラス上の x, y](どれも px、画面は 1280x720)。
"""
import glob, json, os, sys
import numpy as np
import png
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paths import BUILD

SRC = os.path.join(BUILD, "render")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "studio", "cg")
W, H = 1280, 720
FOREHEAD = 241               # 第三の目の高さ(田中の眉と生え際の間)
GUTTER, MARGIN = 8, 6          # 縮小表示(ミップマップ)で隣の絵がにじまないための余白
CAST = ["tanaka", "sato", "suzuki", "takahashi", "watanabe", "self"]
ROOMS = ["study", "living", "window", "window_night", "door", "shelf", "dark"]
# 参加者ごとの Web カメラの写り(明るさ, コントラスト, 彩度)
CAMERA = dict(
    tanaka=(1.16, 0.20, 1.02), sato=(1.20, 0.20, 1.00), suzuki=(1.14, 0.16, 1.00),
    takahashi=(1.20, 0.20, 1.02), watanabe=(1.18, 0.18, 0.98), self=(1.22, 0.14, 0.96),
)
# 部屋だけの補正(明るさ, ぼかし)。本棚は細かくて明るく、顔より目立つので抑える
BACKDROP = dict(study=(0.74, 1.1))
CAMERA_OF = dict(study="tanaka", living="sato", window="suzuki", window_night="suzuki", door="takahashi", shelf="watanabe", dark="self")

rects = {}
for f in glob.glob(os.path.join(SRC, "*.json")):
    d = json.load(open(f))
    rects.update({k: v for k, v in d.items() if isinstance(v, list)})
anchors = json.load(open(os.path.join(SRC, "anchors.json")))


def read16(name):
    """Pillow は 16bit RGBA を 8bit に落とすので、階調を残すために pypng で読む"""
    w, h, rows, meta = png.Reader(filename=os.path.join(SRC, name + ".png")).asDirect()
    a = np.vstack([np.asarray(r, np.uint16) for r in rows]).reshape(h, w, meta["planes"])
    return a.astype(np.float32) / (2 ** meta["bitdepth"] - 1)


def grade(rgb, who):
    gain, contrast, sat = CAMERA[who]
    x = np.clip(rgb * gain, 0, None)
    x = x / (1 + np.clip(x - 0.8, 0, None) * 0.55)                      # 白飛びをなだらかに
    x = np.clip(x, 0, 1)
    s = x * x * (3 - 2 * x)
    x = x + (s - x) * contrast
    l = (x * (0.2126, 0.7152, 0.0722)).sum(-1, keepdims=True)
    return np.clip(l + (x - l) * sat, 0, 1)


def bleed(a):
    """透明な所にも縁の色を広げておく(圧縮で縁が黒ずまないように)"""
    rgb, al = a[..., :3], a[..., 3:]
    out, known = rgb * (al > 0.02), (al > 0.02).astype(np.float32)
    acc, wacc = out * al, known * al
    for s in (1.5, 4, 10):
        w = ndi.gaussian_filter(wacc[..., 0], s)[..., None]
        c = np.stack([ndi.gaussian_filter(acc[..., i], s) for i in range(3)], -1)
        fill = c / np.maximum(w, 1e-6)
        m = (known < 0.5) & (w > 1e-4)
        out = np.where(m, fill, out); known = np.where(m, 1, known)
    return np.concatenate([out, al], -1)


def feather(h, w, px, sides=(1, 1, 1, 1)):
    """四辺を 0 まで落とす重み。sides = 左, 上, 右, 下(0 の辺は画面の端なので落とさない)"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.full((h, w), 1e3, np.float32)
    for s, v in zip(sides, (x, y, w - 1 - x, h - 1 - y)):
        if s:
            d = np.minimum(d, v - 1)
    t = np.clip(d / px, 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


def crop(a, rect=(0, 0, W, H)):
    """不透明な所だけ残す"""
    l, t, r, b = rect
    ys, xs = np.where(a[..., 3] > 0.004)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    h, w = a.shape[:2]
    x0 = 0 if l + x0 <= 1 else max(0, x0 - MARGIN); y0 = 0 if t + y0 <= 1 else max(0, y0 - MARGIN)
    x1 = w if l + x1 >= W - 1 else min(w, x1 + MARGIN); y1 = h if t + y1 >= H - 1 else min(h, y1 + MARGIN)
    return a[y0:y1, x0:x1], (l + int(x0), t + int(y0), l + int(x1), t + int(y1))


def extrude(a, rect):
    """画面の端に接する辺は、余白にも同じ色を延ばす(揺れたときに隙間が出ない)"""
    l, t, r, b = rect
    p = [(GUTTER // 2 if t <= 0 else 0, GUTTER // 2 if b >= H else 0), (GUTTER // 2 if l <= 0 else 0, GUTTER // 2 if r >= W else 0), (0, 0)]
    return np.pad(a, p, mode="edge"), p[1][0], p[0][0]


def pack(items, width):
    """背の高い順に棚へ詰める。items = {名前: (絵, 矩形)}"""
    x = y = shelf = 0
    place, used = {}, 0
    for n, (a, rect) in sorted(items.items(), key=lambda kv: -kv[1][0].shape[0]):
        e, ox, oy = extrude(a, rect)
        h, w = e.shape[:2]
        if x + w > width:
            x, y, shelf = 0, y + shelf + GUTTER, 0
        place[n] = (e, rect, x + ox, y + oy, x, y)
        x += w + GUTTER; shelf = max(shelf, h); used = max(used, x)
    sheet = np.zeros((y + shelf, used - GUTTER, 4), np.float32)
    layers = {}
    for n, (e, rect, ax, ay, px, py) in place.items():
        sheet[py:py + e.shape[0], px:px + e.shape[1]] = e
        layers[n] = [*rect, ax, ay]
    return sheet, layers


def save(a, name, quality):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA" if a.shape[-1] == 4 else "RGB")
    f = os.path.join(OUT, name + ".webp")
    im.save(f, "WEBP", quality=quality, method=6, alpha_quality=100)
    print(f"{name:14s} {im.width}x{im.height} {os.path.getsize(f) / 1024:6.1f} KB", flush=True)
    return dict(size=[im.width, im.height])


def have(n):
    return os.path.exists(os.path.join(SRC, n + ".png"))


def person(who):
    items = {}
    def put(key, src, patch=0):
        if not have(src):
            return
        a = read16(src)
        a[..., :3] = grade(a[..., :3], "self" if src.startswith(who + "_dark") else who)
        rect = tuple(rects[src])
        if patch:
            a[..., 3:] *= feather(*a.shape[:2], patch)
            items[key] = (bleed(a), rect)
        else:
            a[..., 3] = np.where(a[..., 3] < 0.01, 0, a[..., 3])
            c, r = crop(a, rect)
            items[key] = (bleed(c), r)
    put("body", who + "_body"); put("head", who + "_head")
    for v in ("half", "closed", "left", "right", "stare"):
        put(v, f"{who}_eye_{v}", 12)
    for v in "abc":
        put("mouth_" + v, f"{who}_mouth_{v}", 12)
    put("back_body", who + "_back_body"); put("back_head", who + "_back_head")
    for v in ("open", "half", "stare"):
        put("red_" + v, f"{who}_red_eye_{v}", 12)
    put("dark_body", who + "_dark_body"); put("dark_head", who + "_dark_head")
    for v in ("half", "closed", "stare"):
        put("dark_" + v, f"{who}_dark_eye_{v}", 12)
    if have(f"{who}_third_0"):
        for i in range(8):
            im, rect = third_eye(who, i)
            im[..., :3] = grade(im[..., :3], who)
            items[f"third_{i}"] = (bleed(im), rect)
    sheet, layers = pack(items, 1280)
    info = save(sheet, who, 90)
    info.update(layers=layers, face=face(anchors[who], items["head"]))
    if "dark_head" in items:
        info["darkFace"] = face(anchors[who + "_dark"], items["dark_head"])
    return info


def third_eye(who, i, scale=1.25):
    """片目の絵を額へ移植する。まわりの肌の色に溶けるよう、差を境界からなめらかに広げて埋める(ポアソン合成)"""
    src = read16(f"{who}_third_{i}")[..., :3]
    l, t, r, b = rects[f"{who}_third_{i}"]
    a = anchors[who]
    ex, ey = a["eye.L"][0] - l, a["eye.L"][1] - t
    # 目頭のひだが額では傷に見えるので、瞳より内側は、目尻の側を裏返して左右対称にする
    y, x = np.mgrid[0:b - t, 0:r - l].astype(np.float32)
    mirror = np.stack([ndi.map_coordinates(src[..., c], [y, np.clip(2 * ex - x, 0, r - l - 1)], order=1) for c in range(3)], -1)
    inner = np.clip((ex - 7 - x) / 6, 0, 1)[..., None]
    src = src * (1 - inner) + mirror * inner
    # 額に合わせて少し大きくする
    h, w = int((b - t) * scale), int((r - l) * scale)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    src = np.stack([ndi.map_coordinates(src[..., c], [y / scale, x / scale], order=3, mode="nearest") for c in range(3)], -1)
    src = np.clip(src, 0, 1)
    ex, ey = ex * scale, ey * scale
    left, top = int(round((a["eye.L"][0] + a["eye.R"][0]) / 2 - ex)), FOREHEAD - int(round(ey))
    rect = (left, top, left + w, top + h)
    dst = read16(f"{who}_head")[rect[1]:rect[3], rect[0]:rect[2], :3]
    d = np.sqrt(((x - ex) / (33 * scale)) ** 2 + ((y - ey - 1) / (17.5 * scale)) ** 2)
    inside = (d < 1)[..., None]
    ls, ld = np.log(src + 0.01), np.log(dst + 0.01)
    g = ld - ls
    f = np.where(inside, 0, g)
    for _ in range(2500):
        f = np.where(inside, (np.roll(f, 1, 0) + np.roll(f, -1, 0) + np.roll(f, 1, 1) + np.roll(f, -1, 1)) / 4, g)
    # 肌には色ごとの差を、白目と瞳には明るさの差だけを足す(白目が青くならないように)
    lum = lambda c: c @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    vivid = (src.max(-1) - src.min(-1)) / (src.max(-1) + 0.01)
    skin = np.clip((vivid - 0.16) / 0.14, 0, 1) * np.clip((lum(src) - 0.06) / 0.08, 0, 1)
    out = np.exp(ls + f * skin[..., None] + lum(f)[..., None] * (1 - skin[..., None]))
    # 眼窩のくぼみとまぶたの丸みを浅くする(平らな額では、こぶや傷に見えるので)
    ratio = np.log(lum(out) / lum(dst + 0.01))
    relief = ndi.gaussian_filter(ratio * skin, 5) / np.maximum(ndi.gaussian_filter(skin, 5), 0.02)
    flat = ratio - relief * 0.65
    flat = np.where(flat > 0, flat * 0.3, flat)
    out *= np.exp(flat - ratio)[..., None]
    al = np.clip((1.06 - d) / 0.16, 0, 1)[..., None]
    return np.concatenate([np.clip(out - 0.01, 0, 1), al * al * (3 - 2 * al)], -1).astype(np.float32), rect


def face(a, head):
    """動きの中心に使う基準: 顔の中心 x、目・あご・襟(首の見えている下端)の y"""
    cx = (a["eye.L"][0] + a["eye.R"][0]) / 2
    col = head[0][:, int(round(a["special04"][0])) - head[1][0], 3]
    run = np.where(col > 0.5)[0]
    below = run[run > a["special04"][1] - head[1][1]]
    gap = np.where(np.diff(below) > 1)[0]
    collar = head[1][1] + int(below[gap[0]] if len(gap) else below[-1])
    return dict(x=round(cx, 1), eye=round((a["eye.L"][1] + a["eye.R"][1]) / 2, 1), chin=a["special04"][1], collar=collar)


def backdrop(src, room):
    a = read16(src)[..., :3]
    gain, blur = BACKDROP.get(room, (1, 0))
    if blur:
        a = np.stack([ndi.gaussian_filter(a[..., i], blur) for i in range(3)], -1)
    return grade(a * gain, CAMERA_OF[room])


def prop(name, parts, room, soft):
    """部屋に重ねる小物。何通りかの絵を1枚に詰める。四辺は soft px ぼかして、部屋の絵になじませる"""
    items = {}
    for k in parts:
        a = backdrop(f"{name}_{k}", room or k)
        l, t, r, b = rects[f"{name}_{k}"]
        items[str(k)] = (np.concatenate([a, feather(*a.shape[:2], soft, (l > 0, t > 0, r < W, b < H))], -1), (l, t, r, b))
    sheet, layers = pack(items, 2048)
    return {**save(sheet, name, 86), "layers": layers}


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else None
    mf = os.path.join(OUT, "manifest.json")
    M = json.load(open(mf)) if os.path.exists(mf) else dict(cast={}, rooms={}, props={})
    for who in CAST:
        if have(who + "_head") and have(who + "_body") and (not only or who in only):
            M["cast"][who] = person(who)
    for rm in ROOMS:
        if have("room_" + rm) and (not only or rm in only):
            M["rooms"][rm] = save(backdrop("room_" + rm, rm), rm, 88)
    for name, parts, room, soft in (("chair", ("study", "dark"), None, 40), ("plant", range(6), "living", 10), ("figure", range(7), "door", 10)):
        if have(f"{name}_{parts[-1]}") and (not only or name in only):
            M["props"][name] = prop(name, parts, room, soft)
    json.dump(M, open(mf, "w"), ensure_ascii=False, separators=(",", ":"))
