// 画面に出る文字だけを BIZ UDPゴシックから切り出して src/font/ に書き出す。
// npm run dev / build の前に自動で走る。文言を変えたら、ビルドし直せば足りない字も入る。
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import subsetFont from "subset-font";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const FILES = "node_modules/@fontsource/biz-udpgothic";

const sources = (await readdir(new URL("src/", root), { recursive: true })).filter((f) => /\.jsx?$/.test(f));
const withoutComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
const text = (await Promise.all(sources.map((f) => read(`src/${f}`)))).map(withoutComments).join("");
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
const chars = [...new Set([...text, ...ascii])].filter((c) => c >= " ");
// 和文のファイルに入っている字と、欧文のファイルに入っている字を分ける
const isJapanese = (c) => c.codePointAt(0) > 0x2000;
const range = (list) => list.map((c) => `U+${c.codePointAt(0).toString(16)}`).join(",");

await mkdir(new URL("src/font/", root), { recursive: true });
const faces = [];
let total = 0;
for (const weight of [400, 700]) {
  for (const [script, list] of [["japanese", chars.filter(isJapanese)], ["latin", chars.filter((c) => !isJapanese(c))]]) {
    const source = await readFile(new URL(`${FILES}/files/biz-udpgothic-${script}-${weight}-normal.woff2`, root));
    const font = await subsetFont(source, list.join(""), { targetFormat: "woff2" });
    const name = `${script}-${weight}.woff2`;
    await writeFile(new URL(`src/font/${name}`, root), font);
    faces.push(`@font-face{font-family:"BIZ UDPGothic";font-weight:${weight};font-display:swap;src:url("./${name}") format("woff2");unicode-range:${range(list)}}`);
    total += font.length;
  }
}
await writeFile(new URL("src/font/font.css", root), `/* scripts/gen-font.mjs が作る。手で直さない */\n${faces.join("\n")}\n`);
await copyFile(new URL(`${FILES}/LICENSE`, root), new URL("public/OFL.txt", root)); // 書体と一緒に配る決まり
console.log(`BIZ UDPGothic: ${chars.length} 文字, ${(total / 1024).toFixed(0)} KB`);
