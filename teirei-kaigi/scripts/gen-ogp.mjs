// OGP画像・アプリアイコンの生成。
//
// 使い方: npm i && npm run gen:ogp
// 出力: public/ogp.jpg (1200x630), public/icon-512.png, public/apple-touch-icon.png
//
// 会議タイルはゲームと同じ素材(src/studio/cg)から組むので、素材を差し替えたら作り直す。
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import subsetFont from "subset-font";
import { BASE_PARTICIPANTS, SELF } from "../src/participants.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const cg = (name) => join(root, "src/studio/cg", name);
const manifest = JSON.parse(await readFile(cg("manifest.json"), "utf8"));
const FIGURE = 2; // 廊下の人影の立ち位置(0 が奥)。縮んでも気づける程度に近づける

// --- 会議タイル --------------------------------------------------------------

// 素材の1枚 [画面上の左, 上, 右, 下, アトラス上の x, y] を切り出す
const cut = async (who, [l, t, r, b, x, y]) => ({
  input: await sharp(cg(`${who}.webp`)).extract({ left: x, top: y, width: r - l, height: b - t }).png().toBuffer(),
  left: l, top: t,
});

// 部屋に座って、カメラをじっと見ている参加者(目の差分 stare を重ねる)
async function portrait(p) {
  const { layers } = manifest.cast[p.id];
  const person = ["body", "head", "stare"].map((name) => cut(p.id, layers[name]));
  // この絵にも異変が1つある: 高橋さんの後ろの廊下に、誰かが立っている
  const behind = p.room === "door" ? [cut("figure", manifest.props.figure.layers[FIGURE])] : [];
  return sharp(cg(`${p.room}.webp`)).composite(await Promise.all([...behind, ...person])).png().toBuffer();
}

async function tile(p, w, h) {
  const width = Math.round((720 * w) / h);
  const image = await sharp(await portrait(p)).extract({ left: Math.round(640 - width / 2), top: 0, width, height: 720 })
    .resize(w, h).png().toBuffer();
  return `data:image/png;base64,${image.toString("base64")}`;
}

// --- SVG → PNG ---------------------------------------------------------------

const fonts = await mkdtemp(join(tmpdir(), "ogp-"));
async function render(svg) {
  // resvg は woff2 を読めないので、使う字だけを TTF に直して渡す
  const files = [];
  for (const script of ["japanese", "latin"]) {
    const source = await readFile(join(root, `node_modules/@fontsource/biz-udpgothic/files/biz-udpgothic-${script}-700-normal.woff2`));
    const file = join(fonts, `${script}.ttf`);
    await writeFile(file, await subsetFont(source, svg.replace(/<[^>]*>/g, ""), { targetFormat: "truetype" }));
    files.push(file);
  }
  const font = { fontFiles: files, loadSystemFonts: false, defaultFontFamily: "BIZ UDPGothic" };
  return new Resvg(svg, { font }).render().asPng();
}

// --- OGP: 全員がこちらを見ている会議画面(代替テキストは index.html の og:image:alt)-----
// タイムラインでは横 500px ほどに縮むので、題名とボタンは大きくする。

const W = 1200, H = 630, GAP = 8, BAR = 156;
const everyone = [...BASE_PARTICIPANTS.slice(0, 3), SELF, ...BASE_PARTICIPANTS.slice(3)];
const tw = Math.floor((W - GAP * 4) / 3), th = Math.floor((H - BAR - GAP * 2) / 2);
const tiles = await Promise.all(everyone.map(async (p, i) => {
  const x = GAP + (i % 3) * (tw + GAP), y = GAP + Math.floor(i / 3) * (th + GAP);
  return `<clipPath id="c${i}"><rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="8"/></clipPath>
    <image href="${await tile(p, tw, th)}" x="${x}" y="${y}" width="${tw}" height="${th}" clip-path="url(#c${i})"/>`;
}));
const middle = H - BAR / 2;
const ogp = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-weight="700">
  <rect width="${W}" height="${H}" fill="#17191c"/>
  ${tiles.join("\n")}
  <text x="34" y="${middle + 32}" font-size="88" letter-spacing="2" fill="#fff">定例会議</text>
  <text x="428" y="${middle - 10}" font-size="31" fill="#eef0f1">異変がなければ、最後まで残る。</text>
  <text x="428" y="${middle + 38}" font-size="31" fill="#eef0f1">異変を感じたら、すぐに</text>
  <rect x="958" y="${middle - 46}" width="208" height="92" rx="12" fill="#cf3329"/>
  <text x="1062" y="${middle + 16}" font-size="46" text-anchor="middle" fill="#fff">退出</text>
</svg>`;

// --- アイコン: 暗い部屋からこちらを見ている「あなた」 ------------------------------

const FACE = { left: 490, top: 178, width: 300, height: 300 };
const icon = async (size, radius) => {
  const corners = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}"/></svg>`);
  const face = await sharp(await portrait(SELF)).extract(FACE).resize(size, size).png().toBuffer();
  return sharp(face).composite([{ input: corners, blend: "dest-in" }]).png({ palette: true, colors: 200, dither: 0.6 }).toBuffer();
};

await mkdir(join(root, "public"), { recursive: true });
const write = (name, data) => writeFile(join(root, "public", name), data);
// PNG だと 700KB を超え、貼っても画像を出さないアプリがある
await write("ogp.jpg", await sharp(await render(ogp)).jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer());
await write("icon-512.png", await icon(512, 107));
await write("apple-touch-icon.png", await icon(180, 0)); // iOS は自分で角を丸める
await rm(fonts, { recursive: true });
console.log("public/ogp.jpg, icon-512.png, apple-touch-icon.png");
