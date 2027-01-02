/* ============================================================
   art-ui : 机・題字・ポチ・はんこ・ボタンの絵
   舞台の絵と おなじ粒の ドットで描き、fit() が決めた大きさ（--u）で CSS にわたす
   ============================================================ */

/* ---- 題字 ----  本文と おなじ DotGothic16 の字を、16×16 の点にしたもの。1行 = 16進4けた */
const LOGO = { ま: '00000100010001007ff8010001007ff80100010001003f0041c0412041103e08', だ: '0000101010481024ff101000200023f820002000400042004400840083f80000', を: '00000200020002007ff004000f00088c10b020c02380448008800880080007f8', お: '00000400040004307f8c0402040007e01c1824044404840484044408381001e0', さ: '0000020002000100009c7fe00040002000100fe8101c2000200010080ff00000', な: '0000040004000800ff7808041000104020402040404047c08860085008880700', い: '000000000000402040204010401040084008400840044104210422001c000000', で: '000000000000fffc00c001080224041208080800080008000400060001f00000' };
/* 1字を 点で描く。x,y = 字のまんなか、p = 1点の画素数、e = ふとらせる画素数（前からの 太さ）。「まだな」は もとの字が 半点ずれている */
function logoChar(g, ch, x, y, p, e = Math.round(p * .52)) {
  const X = Math.round(x - 7.5 * p + ('まだな'.includes(ch) ? p / 2 : 0) - e / 2), Y = Math.round(y - 7.9 * p - e / 2); g.fillStyle = INK;
  for (let r = 0; r < 16; r++) { const v = parseInt(LOGO[ch].substr(r * 4, 4), 16); for (let c = 0; c < 16; c++) if (v & 1 << 15 - c) g.fillRect(X + c * p, Y + r * p, p + e, p + e); }
}
/* 原稿用紙に 縦書きの題字。c = マスの大きさ（舞台の粒）、k = 1粒の画素数。▼のマスは あけておき、ボタンを 重ねる（x,y = そのマスのまんなか） */
function logoPic(c, k, p) {
  const m = 6, gap = 3, W = 3 * c + 2 * gap + m * 2, H = 5 * c + m * 2, cv = mkc((W + 2) * k, (H + 6) * k), g = cv.getContext('2d'), R = (q, x, y, w, h) => { g.fillStyle = q; g.fillRect(x * k, y * k, w * k, h * k); };
  R('rgba(13,8,24,.32)', 1, 5, W + 1, H + 1); R(INK, 1, 0, W, H + 2); R(INK, 0, 1, W + 2, H); R('#fffdf6', 1, 1, W, H); R('#e4dcea', 1, H, W, 1); R('#e4dcea', W, 1, 1, H);
  let x = 0; ['まだ', '▼を', 'おさないで'].forEach((t, i) => {
    const x0 = 1 + W - m - (i + 1) * c - i * gap, y0 = 1 + m; for (let r = 0; r <= 5; r++) R('#b9ded4', x0, y0 + Math.min(r * c, 5 * c - 1), c, 1); R('#b9ded4', x0, y0, 1, 5 * c); R('#b9ded4', x0 + c - 1, y0, 1, 5 * c);
    [...t].forEach((ch, r) => { if (ch === '▼') x = x0 + c / 2; else logoChar(g, ch, (x0 + c / 2) * k, (y0 + (r + .5) * c) * k, p); });
  });
  return { cv, x, y: 1 + m + c / 2 };
}

/* ---- 机 ----  場所ごとに 色だけかえた 木目。[板, 明, 暗, すじ] */
const WOOD = {
  meadow: ['#2f5b9c', '#3a6bb0', '#274d88', '#16305c'], dusk: ['#573284', '#654094', '#492870', '#2c154a'], sunset: ['#8d2b45', '#9e3a52', '#76213a', '#491227'],
  hall: ['#382b62', '#453773', '#2d2150', '#181030'], throne: ['#281a3c', '#33234c', '#1f1330', '#0e0718'], dawn: ['#3088bf', '#419bd0', '#2877aa', '#164f77'],
};
WOOD.village = WOOD.meadow; WOOD.field = WOOD.dusk;
function woodPic([a, b, c, d]) {
  const W = 96, H = 48, k = mkc(W, H), g = k.getContext('2d'), R = (q, x, y, w) => { g.fillStyle = q; x = (x % W + W) % W; g.fillRect(x, y, Math.min(w, W - x), 1); if (x + w > W) g.fillRect(0, y, x + w - W, 1); }; g.fillStyle = a; g.fillRect(0, 0, W, H);
  for (let p = 0; p < 3; p++) { const Y = p * 16; for (let i = 0; i < 15; i++) R(hash2(i, p + 3) > .42 ? c : b, hash2(i, p) * W | 0, Y + 2 + (hash2(i, p + 9) * 13 | 0), 5 + (hash2(i, p + 20) * 24 | 0)); R(d, 0, Y, W); R(b, 0, Y + 1, W); const j = [22, 70, 46][p]; g.fillStyle = d; g.fillRect(j, Y, 1, 16); g.fillStyle = b; g.fillRect(j + 1, Y + 1, 1, 15); g.fillStyle = d; g.fillRect(j - 4, Y + 4, 1, 1); g.fillRect(j + 5, Y + 4, 1, 1); g.fillRect(j - 4, Y + 12, 1, 1); g.fillRect(j + 5, Y + 12, 1, 1); }
  return k;
}

/* ---- ポチ（▼） ---- */
function pochiPic(hollow) {
  const W = 27, H = 20, b = forge(W, H, [
    { p: g => { g.lineWidth = 3.6; g.beginPath(); g.moveTo(5.3, 4.9); g.lineTo(21.7, 4.9); g.lineTo(13.5, 14.9); g.closePath(); g.fill(); g.stroke(); }, c: hollow ? ['#d9d0e6', '#efe9f4', '#fffdf6'] : ['#a01d2e', '#c92a2a', '#ee3b24', '#ff5a3a', '#ff8765'], k: 5, d: .1, b: .06 },
    hollow ? null : { p: ell(7.2, 5, 2.1, .8, -.15), c: ['#ffd9cc'], flat: 0 },
  ]), k = mkc(W, H), g = k.getContext('2d'), s = tint(b, '#fffdf6'); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(s, x, y); g.drawImage(b, 0, 0); return k;
}
/* 題字のマスに おさまる 小さいポチ。w = はば（奇数）。形は 1段ずつ せばめて とがらせ、色は 大きい絵から ひろう */
function pochiMini(w) {
  const s = Math.round(w * .16), h = s + (w + 1) / 2, B = pochiPic().getContext('2d').getImageData(0, 0, 27, 20).data, k = mkc(w, h), g = k.getContext('2d');
  for (let y = 0; y < h; y++) { const q = y ? Math.max(0, y - s) : 1; for (let x = q; x < w - q; x++) {
    let c = INK; if (y && x > q && x < w - 1 - q) { let u = 1 + x * 24 / (w - 1), v = 1 + y * 17 / (h - 1); for (let n = 0; n < 6; n++) { const i = (Math.round(v) * 27 + Math.round(u)) * 4; if (B[i] > 120 && B[i + 2] < 210) { c = `rgb(${B[i]},${B[i + 1]},${B[i + 2]})`; break; } u += Math.sign(13 - u) * .8; v += Math.sign(7 - v) * .5; } }
    g.fillStyle = c; g.fillRect(x, y, 1, 1);
  } } return k;
}

/* ---- ちいさい絵 ---- */
const UI = {
  /* 記録の はんこ：はなまる・二重丸・まだ */
  hana: ['....rrrr.rrrr....', '...rr..rrr..rr...', '...r....r....r...', '.rrrr.......rrrr.', 'rr.rr...r...rr.rr', 'r.....rrrrr.....r', 'r....rr...rr....r', 'rr...r.....r...rr', '.rr.rr..r..rr.rr.', 'rr...r.....r...rr', 'r....rr...rr....r', 'r.....rrrrr.....r', 'rr.rr...r...rr.rr', '.rrrr.......rrrr.', '...r....r....r...', '...rr..rrr..rr...', '....rrrr.rrrr....'],
  niju: ['....rrrrrrrrr....', '...rr.......rr...', '..rr.........rr..', '.rr....rrr....rr.', 'rr...rrrrrrr...rr', 'r...rr.....rr...r', 'r...r.......r...r', 'r..rr.......rr..r', 'r..rr.......rr..r', 'r..rr.......rr..r', 'r...r.......r...r', 'r...rr.....rr...r', 'rr...rrrrrrr...rr', '.rr....rrr....rr.', '..rr.........rr..', '...rr.......rr...', '....rrrrrrrrr....'],
  no: ['......xx.xx......', '...xx.......xx...', '..x...........x..', '.x.............x.', '.x.............x.', '.................', 'x...............x', 'x...............x', '.................', 'x...............x', 'x...............x', '.................', '.x.............x.', '.x.............x.', '..x...........x..', '...xx.......xx...', '......xx.xx......'],
  atk: ['..........KK.', '.........KhhK', '........KznhK', '.......KznnK.', '......KqrnK..', '.....KqrrRK..', '....KqrrRK...', '...KqrrRK....', '..KqrrRK.....', '.KWqrRK......', '.KwWRK.......', '..KwK........', '...K.........'],
  pray: ['......K......', '.....KzK.....', '.....KzK.....', '....KzyYK....', '.KKKKzyYKKKK.', 'KzzzzzyyyyyYK', '.KKYyyyyyYKK.', '...KyyyyYK...', '...KyyyyYK...', '..KyyYKyyYK..', '..KyYK.KyYK..', '..KKK...KKK..', '.............'],
  guard: ['.KKKKKKKKKKK.', 'KwcccccCCCCCK', 'KwccccwCCCCdK', 'KwccccwCCCCdK', 'KwcwwwwwwwCdK', 'KwccccwCCCCdK', '.KcccCwCCCdK.', '.KcccCwCCCdK.', '..KcCCwCCdK..', '..KcCCCCCdK..', '...KCCCCdK...', '....KCCdK....', '.....KKK.....'],
  run: ['.............', '....KKKK.....', '....KnBBK....', 'G.G.KnBbK....', '....KnBbK....', '.GG.KnBBKK...', '....KnBBBBKK.', 'G.GKnnBBBBBBK', '...KnBBBBBBbK', '.GGKbbbbbbbbK', '...KwwwwwwwWK', '....KKKKKKKK.', '.............'],
  menu: ['.KKKKKKKKKK..', 'KrrKwwwwwwwK.', 'KrRKwwwwwwwWK', 'KrRKwKKKKKwWK', 'KrRKwwwwwwwWK', 'KrRKwKKKKwwWK', 'KrRKwwwwwwwWK', 'KrRKwKKKKKwWK', 'KrRKwwwwwwwWK', 'KRRKWWWWWWWWK', '.KKKKKKKKKKK.'],
  coin: ['..KKKK..', '.KyyyYK.', 'KyzyyyYK', 'KyzyKyYK', 'KyyyKyYK', 'KyyyyyYK', '.KYYYYK.', '..KKKK..'],
  look: ['...KKKKK.....', '..KccwwcK....', '.KcwwcccCK...', '.KwwcccCCK...', '.KwccccCCK...', '.KcccCCCCK...', '..KcCCCCK....', '...KKKKKBK...', '.......KnBK..', '........KnBK.', '.........KnBK', '..........KBK', '...........K.'],
  talk: ['..KKKKKKKKK..', '.KwwwwwwwwwK.', 'KwwwwwwwwwwWK', 'KwwKwwKwwKwWK', 'KwwKwwKwwKwWK', 'KwwwwwwwwwwWK', 'KwwwwwwwwwwWK', '.KWWWWWWWWWK.', '..KKKwWKKKK..', '....KwK......', '....KK.......'],
  snd1: ['.....KK..K...', '....KwK...K..', '...KwwK.K..K.', 'KKKwwwK..K.K.', 'KwwwwwK..K.K.', 'KwwwwwK..K.K.', 'KKKwwwK..K.K.', '...KwwK.K..K.', '....KwK...K..', '.....KK..K...'],
  snd0: ['.....KK......', '....KwK......', '...KwwK.r..r.', 'KKKwwwK.Rr.rR', 'KwwwwwK..rrR.', 'KwwwwwK..rrR.', 'KKKwwwK.r.Rr.', '...KwwK.R..rR', '....KwK......', '.....KK......'],
  door: ['.KKKKKKKKK.', 'KBBBBBBBBbK', 'KBKKKKKKKbK', 'KBKnnnnBKbK', 'KBKnnnnBKbK', 'KBKnnnnBKbK', 'KBKnnyzBKbK', 'KBKnnyyBKbK', 'KBKnnnnBKbK', 'KBKnnnnBKbK', 'KBKnnnnBKbK', 'KKKKKKKKKKK'],
  drop1: ['..r..', '..r..', '.rrr.', 'rqrrr', 'rqrrr', 'rrrrR', '.rRR.'], drop0: ['..x..', '..x..', '.xxx.', 'xxxxx', 'xxxxx', 'xxxxx', '.xxx.'], drop2: ['..h..', '..h..', '.hhh.', 'hHhhh', 'hHhhh', 'hhhhK', '.hKK.'],
  hana1: ['..rr.rr..', '.r..r..r.', 'r..rrr..r', 'r.r...r.r', '.rr.r.rr.', 'r.r...r.r', 'r..rrr..r', '.r..r..r.', '..rr.rr..'], niju1: ['..rrrrr..', '.r.....r.', 'r..rrr..r', 'r.r...r.r', 'r.r...r.r', 'r.r...r.r', 'r..rrr..r', '.r.....r.', '..rrrrr..'], no1: ['..x.x.x..', '.........', 'x.......x', '.........', 'x.......x', '.........', 'x.......x', '.........', '..x.x.x..'],
  tail: ['KwwwwwwK', '.KwwwwwK', '..KwwwwK', '...KwwwK', '....KwwK', '.....KwK', '......KK'], tailb: ['wDDDDDDw', '.wDDDDDw', '..wDDDDw', '...wDDDw', '....wDDw', '.....wDw', '......ww'],
  up: ['.......', '...K...', '..KKK..', '.KKKKK.', 'KKKKKKK', '.......', '.......'], hub: ['...xxx...', '.xxxxxxx.', '.xxxxxxx.', 'xxxxxxxxx', 'xxxxxxxxx', 'xxxxxxxxx', '.xxxxxxx.', '.xxxxxxx.', '...xxx...'],
};
{ const t = a => [...a[0]].map((_, i) => a.map(r => r[i]).join('')), up = UI.up; UI.dn = [...up].reverse(); UI.lt = t(up); UI.rt = UI.lt.map(r => [...r].reverse().join('')); }
/* ポチの うしろの ぼんやりした 明かり */
function haloPic() { const W = 150, H = 110, k = mkc(W, H), g = k.getContext('2d'); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = 1 - Math.hypot((x - 75) / 74, (y - 55) / 54); if (v <= 0) continue; const b = bay(x, y), c = v * 1.5 - .5 > b ? '#3a1d4a' : v * 1.7 - .15 > b ? '#26163a' : v * 2 > b ? '#170e28' : 0; if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); } } return k; }
/* 結果の画面の 題字：横書き 2段 */
function logoWide() {
  const d = devicePixelRatio || 1, p = Math.max(1, Math.round(Math.min(46, (innerWidth - 84) / 5.4) * d / 16)), c = Math.round(17 * p), b = pochiMini(17), z = Math.max(1, Math.round(c * .8 / 17)), cv = mkc(c * 5 + 2 * p, c * 2 + 3 * p), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  ['まだ▼を', 'おさないで'].forEach((t, r) => [...t].forEach((ch, i, a) => { const x = cv.width / 2 + (i - (a.length - 1) / 2) * c, y = p + (r + .5) * c + r * p; if (ch === '▼') g.drawImage(b, Math.round(x - b.width * z / 2), Math.round(y - b.height * z / 2), b.width * z, b.height * z); else logoChar(g, ch, x, y, p); }));
  cv.style.width = cv.width / d + 'px'; return cv;
}

/* CSS へ わたす（画素ぴったりに 引きのばしてから わたすので、ぼけない） */
const big = (c, U) => { const k = mkc(c.width * U, c.height * U), g = k.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, k.width, k.height); return `url(${k.toDataURL()})`; };
const Skin = { U: 0, area: '' };
function skin(U, area) {
  const st = document.documentElement.style; if (U !== Skin.U) { for (const k in UI) st.setProperty('--i-' + k, big(spr(UI[k], { ...P, x: '#d3c9e0' }), U)); st.setProperty('--i-halo', big(haloPic(), U)); }
  if (WOOD[area] && (U !== Skin.U || area !== Skin.area)) { const w = WOOD[area]; st.setProperty('--wood', big(woodPic(w), U)); w.forEach((c, i) => st.setProperty('--d' + i, c)); Skin.area = area; } Skin.U = U;
}
