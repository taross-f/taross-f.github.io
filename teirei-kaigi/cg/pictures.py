"""部屋に置く印刷物(本の背・カレンダー・ポスター・写真)と窓の外の景色、赤い目の異変の虹彩を描く。"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paths import ASSETS, CACHE, FONTS, PICTURES

FILES = {500: "500Medium/NotoSansJP_500Medium.ttf", 700: "700Bold/NotoSansJP_700Bold.ttf", 900: "900Black/NotoSansJP_900Black.ttf"}


def font(size, weight=500):
    return ImageFont.truetype(os.path.join(FONTS, FILES[weight]), size)


def vtext(d, xy, text, f, fill, step=None):
    """縦書き(1文字ずつ中央揃え)"""
    x, y = xy
    for ch in text:
        b = d.textbbox((0, 0), ch, font=f)
        w = b[2] - b[0]
        d.text((x - w / 2 - b[0], y), ch, font=f, fill=fill)
        y += step or int(f.size * 1.06)
    return y


TITLES = ["会議の技術", "議事録入門", "沈黙の組織論", "続けるための仕組み", "課題管理の実際", "はじめての進捗報告", "決めない会議", "予定調和", "遠隔勤務の心得", "部下の話を聞く",
          "共有事項", "日程調整術", "失敗しない資料作成", "週次という制度", "目標と評価", "中間管理職の心理", "仕事の教科書", "組織は変わらない", "伝わる説明", "数字で見る業務改善",
          "先送りの科学", "引き継ぎ大全", "定時で帰る技術", "合意形成論", "品質管理の基礎", "人事評価の原則", "社内調整", "要件定義の現場", "障害対応の記録", "月曜日の憂鬱"]
AUTH = ["山下", "小林 誠", "大野", "編集部 編", "井上 隆", "佐伯", "長谷川", "森 健", "木村", "斎藤"]
PAL = [("#f4f1ea", "#20242c"), ("#ffffff", "#1d3a6b"), ("#f7f5ef", "#9c2a22"), ("#1f3f73", "#f4f1ea"), ("#a32a24", "#ffffff"), ("#22262e", "#e6e0d2"), ("#2f6b5b", "#f3efe4"),
       ("#e7dfcc", "#3a2c20"), ("#d9a520", "#2a2013"), ("#5d4a7d", "#f4f1ea"), ("#efe9dc", "#14563f"), ("#3b3b3f", "#ffffff"), ("#c9d4dd", "#203040"), ("#f2ede1", "#b3471d"), ("#704026", "#f1e4cc")]


def spines(path, n=64):
    """本の背。1冊 = 128x1024 を横に並べる。"""
    W, H = 128, 1024
    im = Image.new("RGB", (W * n, H))
    rnd = random.Random(7)
    for i in range(n):
        bg, fg = rnd.choice(PAL)
        t = Image.new("RGB", (W, H), bg)
        d = ImageDraw.Draw(t)
        k = rnd.random()
        if k < 0.3:
            d.rectangle([0, H - 190, W, H], fill=fg)
        elif k < 0.5:
            d.rectangle([0, 0, W, 90], fill=rnd.choice(PAL)[1])
        elif k < 0.6:
            d.rectangle([0, 130, W, 138], fill=fg); d.rectangle([0, H - 220, W, H - 212], fill=fg)
        title = rnd.choice(TITLES)
        size = min(92, int(600 / max(len(title), 5)))
        y = vtext(d, (W / 2, 150), title, font(size, rnd.choice([500, 700, 900])), fg)
        vtext(d, (W / 2, max(y + 40, H - 330)), rnd.choice(AUTH).replace(" ", ""), font(38, 500), fg if k >= 0.3 or y + 40 < H - 330 else bg)
        d.ellipse([W / 2 - 18, H - 74, W / 2 + 18, H - 38], outline=bg if k < 0.3 else fg, width=5)
        im.paste(t, (i * W, 0))
    im.save(path, quality=92)


def binders(path, n=16):
    """議事録のファイル。背ラベルに年度と月。"""
    W, H = 256, 1024
    im = Image.new("RGB", (W * n, H))
    cols = ["#24456f", "#2b2f36", "#24456f", "#7d8288", "#24456f", "#2b2f36"]
    for i in range(n):
        t = Image.new("RGB", (W, H), cols[i % len(cols)])
        d = ImageDraw.Draw(t)
        d.rectangle([44, 110, W - 44, 720], fill="#f6f5f0", outline="#c9c6bb", width=3)
        y = vtext(d, (W / 2, 126), "定例会議", font(74, 700), "#22252b")
        vtext(d, (W / 2, y + 18), "議事録", font(50, 500), "#22252b")
        d.text((W / 2, 684), f"{i + 1}", font=font(44, 700), fill="#22252b", anchor="mm")
        d.ellipse([W / 2 - 34, 790, W / 2 + 34, 858], outline="#aab0b8", width=9)
        im.paste(t, (i * W, 0))
    im.save(path, quality=92)


def calendar(path):
    """2026年6月。写真 + 日付"""
    W, H = 900, 1240
    im = Image.new("RGB", (W, H), "#fbfaf6")
    d = ImageDraw.Draw(im)
    g = np.linspace(0, 1, 600)[:, None]
    sky = (np.array([168, 196, 214]) * (1 - g) + np.array([226, 226, 210]) * g)[:, None].repeat(W - 80, 1).reshape(600, W - 80, 3)
    ph = Image.fromarray(sky.astype(np.uint8))
    p = ImageDraw.Draw(ph)
    rnd = random.Random(3)
    for lay, (c, base, amp) in enumerate([((134, 160, 168), 350, 60), ((92, 126, 120), 430, 46), ((52, 92, 74), 510, 34)]):
        pts = [(0, 600)]
        for x in range(0, W - 60, 20):
            pts.append((x, base + amp * math.sin(x * 0.007 * (lay + 1) + lay * 2) + rnd.uniform(-5, 5)))
        pts.append((W, 600))
        p.polygon(pts, fill=c)
    im.paste(ph, (40, 40))
    d.text((60, 676), "6", font=font(120, 700), fill="#23262c")
    d.text((150, 760), "2026", font=font(40, 500), fill="#6a6f78")
    for i, w in enumerate("日月火水木金土"):
        x = 60 + 130 * i - 20 + 20
        d.text((x + 20, 850), w, font=font(34, 500), fill="#b3261e" if i == 0 else "#2a5ea8" if i == 6 else "#5b606a", anchor="mm")
    for day in range(1, 31):
        k = day  # 6/1 は月曜
        r, c = divmod(k, 7)
        d.text((80 + 130 * c, 920 + 64 * r), str(day), font=font(46, 500), fill="#b3261e" if c == 0 else "#2a5ea8" if c == 6 else "#23262c", anchor="mm")
    im.save(path, quality=93)


def poster(path):
    W, H = 900, 1260
    im = Image.new("RGB", (W, H), "#efe9dc")
    d = ImageDraw.Draw(im)
    d.rectangle([70, 70, W - 70, 900], fill="#d8a53a")
    d.ellipse([250, 210, 690, 650], fill="#b8402a")
    d.polygon([(70, 900), (70, 700), (330, 520), (560, 760), (700, 640), (W - 70, 780), (W - 70, 900)], fill="#27505a")
    d.polygon([(70, 900), (70, 820), (400, 740), (W - 70, 860), (W - 70, 900)], fill="#16343c")
    d.text((70, 960), "山と余白", font=font(96, 900), fill="#22262b")
    d.text((72, 1090), "版画展", font=font(46, 500), fill="#22262b")
    d.text((W - 70, 1090), "春", font=font(46, 500), fill="#22262b", anchor="ra")
    im = im.filter(ImageFilter.GaussianBlur(0.8))
    im.save(path, quality=93)


def photo(path, kind):
    """写真立ての中身"""
    W, H = 600, 450
    y = np.linspace(0, 1, H)[:, None]
    a, b = [((150, 190, 220), (235, 228, 205)), ((244, 196, 150), (120, 120, 150)), ((190, 210, 215), (160, 180, 150)), ((214, 200, 184), (150, 120, 100))][kind % 4]
    im = Image.fromarray((np.array(a) * (1 - y) + np.array(b) * y)[:, None].repeat(W, 1).reshape(H, W, 3).astype(np.uint8))
    d = ImageDraw.Draw(im)
    if kind % 2 == 0:   # 海と人影2つ
        d.rectangle([0, 270, W, H], fill=(86, 128, 142)); d.rectangle([0, 350, W, H], fill=(206, 188, 150))
        for x, h, c in ((250, 150, (60, 58, 70)), (330, 120, (150, 66, 60))):
            d.ellipse([x - 20, 360 - h, x + 20, 400 - h], fill=(70, 52, 44)); d.rounded_rectangle([x - 28, 400 - h, x + 28, 400], 16, fill=c)
    else:               # 山
        d.polygon([(0, H), (0, 300), (200, 130), (330, 260), (430, 170), (W, 320), (W, H)], fill=(70, 86, 104)); d.polygon([(0, H), (0, 370), (W, 340), (W, H)], fill=(52, 70, 56))
    im.filter(ImageFilter.GaussianBlur(3)).save(path, quality=90)


def outside(path, night):
    """窓の外。空と、向かいの建物。"""
    W, H = 2048, 1400
    y = np.linspace(0, 1, H)[:, None, None]
    top, bot = ((9, 12, 24), (34, 34, 52)) if night else ((140, 178, 216), (232, 238, 242))
    sky = np.array(top) * (1 - y) + np.array(bot) * y
    im = Image.fromarray(np.broadcast_to(sky, (H, W, 3)).astype(np.uint8).copy())
    d = ImageDraw.Draw(im)
    rnd = random.Random(21)      # 建物の並びは昼夜で同じにする
    sky_rnd, win = random.Random(5), random.Random(8)
    if not night:
        cl = Image.new("L", (W, H), 0)
        c = ImageDraw.Draw(cl)
        for _ in range(60):
            x, yy, r = sky_rnd.uniform(0, W), sky_rnd.uniform(60, 520), sky_rnd.uniform(50, 190)
            c.ellipse([x - r * 1.7, yy - r * 0.35, x + r * 1.7, yy + r * 0.35], fill=sky_rnd.randint(60, 150))
        im.paste((250, 251, 252), mask=cl.filter(ImageFilter.GaussianBlur(46)))
        d = ImageDraw.Draw(im)
    for depth in range(3):
        x = -60
        while x < W:
            w = rnd.randint(170, 360)
            h = int(rnd.uniform(0.28, 0.52) * H * (1.05 - 0.22 * depth)) if depth else int(rnd.uniform(0.40, 0.62) * H)
            base = [(168, 182, 196), (176, 174, 168), (150, 146, 138)][depth]
            k = rnd.uniform(0.86, 1.08)
            col = tuple(int(v * k * (0.13 if night else 1)) for v in base)
            d.rectangle([x, H - h, x + w, H], fill=col)
            sx, sy, ww, wh = 46, 62, 24, 32
            for yy in range(H - h + 40, H, sy):
                for xx in range(x + 24, x + w - 30, sx):
                    if night:
                        lit = win.random() < 0.26
                        c = win.choice([(255, 214, 150), (255, 232, 190), (206, 224, 255)]) if lit else (12, 14, 22)
                    else:
                        v = win.uniform(0.55, 0.78)
                        c = tuple(int(q * v) for q in (150, 170, 190))
                    d.rectangle([xx, yy, xx + ww, yy + wh], fill=c)
            x += w + rnd.randint(-10, 30)
    im.filter(ImageFilter.GaussianBlur(2.2)).save(path, quality=92)


def red_eyes(path):
    """茶色の目の虹彩だけを赤くする"""
    im = np.asarray(Image.open(os.path.join(ASSETS, "textures", "eyes_brown.png")).convert("RGBA")).astype(float)
    rgb, high, lum = im[..., :3], im[..., :3].max(2), im[..., :3].mean(2)
    vivid = (high - rgb.min(2)) / np.maximum(high, 1)
    iris = (np.clip((vivid - 0.35) / 0.2, 0, 1) * (lum < 190))[..., None]
    red = np.stack([np.clip(lum * 2.2 + 110, 0, 255), lum * 0.14, lum * 0.10], 2)
    out = rgb * (1.0, 0.90, 0.88) * (1 - iris) + red * iris
    Image.fromarray(np.concatenate([out, im[..., 3:]], 2).clip(0, 255).astype(np.uint8)).save(path)


if __name__ == "__main__":
    os.makedirs(PICTURES, exist_ok=True)
    p = lambda n: os.path.join(PICTURES, n)
    spines(p("spines.jpg")); binders(p("binders.jpg")); calendar(p("calendar.jpg")); poster(p("poster.jpg"))
    for i in range(4):
        photo(p(f"photo{i}.jpg"), i)
    outside(p("outside_day.jpg"), False); outside(p("outside_night.jpg"), True)
    red_eyes(os.path.join(CACHE, "eyes_red.png"))
