// src/ を1枚の HTML にまとめて ../apps/mada-osanaide/ に書き出す（圧縮・難読化はしない）。
// フォントは使う文字だけに切り詰めて埋めこむので、外部アセットは持たない。
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import subsetFont from "subset-font";

const here = (path) => new URL(path, import.meta.url);
const text = (path) => readFile(here(path), "utf8");
const OUT = "../apps/mada-osanaide/";

// 読みこむ順番に意味がある（後ろのファイルが前のファイルの定数を使う）
const SCRIPTS = ["art-core", "art-foes", "art-map", "art-scene", "art-ui", "ui", "audio", "stage", "maps", "rules", "story", "main"];

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));
const KANA = [...range(0x3041, 0x3096), ...range(0x30a1, 0x30fa), "ー", "・"];
const BASE = [..." 　、。「」『』！？…―ー・（）／：＋－", ...range(0xff10, 0xff5a), ...range(0x20, 0x7e)];

function unicodeRange(chars) {
  const runs = [];
  for (const c of [...chars].map((ch) => ch.codePointAt(0)).sort((a, b) => a - b)) {
    const last = runs.at(-1);
    if (last && c === last[1] + 1) last[1] = c;
    else runs.push([c, c]);
  }
  const hex = (n) => n.toString(16).toUpperCase();
  return runs.map(([a, b]) => (a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`)).join(",");
}

async function fontFace(family, file, chars) {
  const font = await subsetFont(await readFile(here(`node_modules/@fontsource/${file}`)), chars.join(""), { targetFormat: "woff2" });
  return `@font-face{font-family:${family};src:url(data:font/woff2;base64,${font.toString("base64")}) format('woff2');font-display:block;unicode-range:${unicodeRange(chars)}}`;
}

const page = await text("src/page.html");
const scripts = await Promise.all(SCRIPTS.map((name) => text(`src/${name}.js`)));

const used = new Set([page, ...scripts].join(""));
const printed = [...new Set([...used, ...KANA, ...BASE])].filter((c) => c >= " ");
const isJapanese = (c) => c.codePointAt(0) > 0x2ff || c === "…";
// 赤ペンの文字は「はなまる」と「よりみち」の名前にしか使わない
const records = [...scripts[SCRIPTS.indexOf("ui")].matchAll(/const (?:FOUND|SIDE) = \[(.*?)\n\];/gs)].map((m) => m[1]).join("");
const penned = [...new Set([...[...records.matchAll(/\['\w+', '([^']+)'/g)].flatMap((m) => [...m[1]]), ...KANA])];

const fonts = [
  "/* フォント（使う文字だけ埋めこみ） ライセンス全文は OFL.txt",
  "   DotGothic16: Copyright 2020 The DotGothic16 Project Authors (https://github.com/fontworks-fonts/DotGothic16/)",
  "   Klee One: Copyright 2020 The Klee Project Authors (https://github.com/fontworks-fonts/Klee)",
  "   いずれも SIL Open Font License 1.1 https://openfontlicense.org */",
  await fontFace("Dot", "dotgothic16/files/dotgothic16-japanese-400-normal.woff2", printed.filter(isJapanese)),
  await fontFace("Dot", "dotgothic16/files/dotgothic16-latin-400-normal.woff2", printed.filter((c) => !isJapanese(c))),
  await fontFace("Pen", "klee-one/files/klee-one-japanese-600-normal.woff2", penned),
  "",
].join("\n");

const html = page
  .replace("/*FONTS*/", () => fonts)
  .replace("<!--SCRIPTS-->", () => `<script>\n{\n${scripts.join("\n")}\n}\n</script>`);

const licence = async (pkg) => (await text(`node_modules/@fontsource/${pkg}/LICENSE`)).trim();
await mkdir(here(OUT), { recursive: true });
await writeFile(here(`${OUT}index.html`), html);
await writeFile(here(`${OUT}OFL.txt`), `${await licence("dotgothic16")}\n\n${"=".repeat(60)}\n\n${await licence("klee-one")}\n`);
for (const name of ["ogp.png", "icon-512.png", "apple-touch-icon.png"]) await copyFile(here(`public/${name}`), here(OUT + name));
console.log(`apps/mada-osanaide/index.html ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB (fonts ${(fonts.length / 1024).toFixed(0)} KB)`);
