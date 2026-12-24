/* ============================================================
   art-foes : バトル用の大きな絵（フレームを先に焼いておく）
   ============================================================ */
const R = {
  ink: ['#2b2140', '#43306b', '#5f44a0', '#8a68d8', '#c9aef7'],
  paper: ['#9fa9cf', '#cdd6ec', '#eef2fb', '#fffefa'],
  skin: ['#d9805e', '#f3ad82', '#ffd2a8', '#ffe6c8'],
  hair: ['#2b2140', '#4a2f63', '#6d4690', '#9a6fc0'],
  red: ['#8f1a35', '#c92a2f', '#ee3b24', '#ff7a52'],
  wood: ['#b8622e', '#e08f43', '#f8c06a', '#ffe2a0'],
  teal: ['#17505f', '#1f7f86', '#35b3a6', '#8be3c4'],
  gold: ['#b5641e', '#e8942a', '#ffc83a', '#fff0a0'],
  leaf: ['#1c5a56', '#2c8a5c', '#5fbd55', '#bfe873'],
  dark: ['#1a1230', '#2b2140', '#43306b', '#6a4b9c'],
};
const W0 = '#fffefa';

/* ---- もじもじ：インクびんから出てこられない、はずかしがり ---- */
const MO = ['..#....', '######.', '..#....', '#####..', '..#...#', '..#...#', '...###.'];
const dots = (rows, x, y) => g => rows.forEach((r, j) => [...r].forEach((q, i) => q === '#' && g.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1)));
function drawMoji(t, hurt = 0) {
  const s = Math.sin(t * TAU), c2 = Math.sin(t * TAU * 2), W = 64, H = 74, cx = 32, by = 70, f = 1.4 + c2 * 1.5, hy = 25 + s * 1.4 + hurt * 4;
  const look = hurt ? 0 : s * .8, Y = Math.round(by - 23);
  return forge(W, H, [
    { p: many(ell(cx - 11, by - 1, 6.5, 3.2), ell(cx + 11, by - 1, 6.5, 3.2)), c: R.ink, k: 4 },
    /* びん */
    { p: blob(cx - 12, Y - 2, cx - 14, Y + 2, cx - 24, Y + 1, cx - 24, Y + 8, cx - 24, Y + 14, cx - 24, by - 2, cx - 18, by - 2, cx - 8, by - 1, cx + 8, by - 1, cx + 18, by - 2, cx + 24, by - 2, cx + 24, Y + 14, cx + 24, Y + 8, cx + 24, Y + 1, cx + 14, Y + 2, cx + 12, Y - 2), c: ['#17606f', '#2c9aa8', '#7fdcd8', '#e9fffb'], k: 6, d: .18 },
    { p: blob(cx - 19, Y + 6, cx - 10, Y + 4 + s, cx + 8, Y + 8 - s, cx + 19, Y + 6, cx + 20.5, Y + 9, cx + 20.5, by - 6, cx + 17, by - 5, cx + 8, by - 4, cx - 8, by - 4, cx - 17, by - 5, cx - 20.5, by - 6, cx - 20.5, Y + 9, cx - 19, Y + 6), c: R.ink, k: 7, d: .2 },
    { p: many(stroke(2, cx - 20, Y + 7, cx - 20, Y + 14), ell(cx - 19.6, Y + 17, 1.2, 1.2)), c: ['#e9fffb'], flat: 0 },
    { p: poly(cx - 8, Y + 6, cx + 8, Y + 6, cx + 8, Y + 18, cx - 8, Y + 18), c: R.paper, k: 3, ol: true, b: .1 },
    { p: dots(MO, cx - 3, Y + 9), c: [INK], flat: 0 },
    /* びんの口（うしろ） */
    { p: ell(cx, Y - 3, 16, 4), c: ['#17606f', '#2c9aa8'], k: 3, ol: true },
    /* 中から出てくるあたま */
    { p: blob(cx - 12, Y - 2, cx - 24, Y - 8, cx - 23, hy - 14, cx - 6, hy - 16.5, cx - 2, hy - 18, cx + 3, hy - 18, cx + 6, hy - 16.5, cx + 23, hy - 14, cx + 24, Y - 8, cx + 12, Y - 2, cx + 6, Y, cx - 6, Y, cx - 12, Y - 2), c: R.ink, k: 15, d: .22, ol: true },
    { p: many(ell(cx - 14, hy + 5, 4, 2.4), ell(cx + 13.5, hy + 5, 4, 2.4)), c: ['#ff7fa8'], flat: 0, tex: (x, y) => (x + y) & 1 ? -1 : 0 },
    ...(hurt ? [
      { p: many(stroke(1.9, cx - 13, hy - 5, cx - 7, hy - 1.5, cx - 13, hy + 2), stroke(1.9, cx + 13, hy - 5, cx + 7, hy - 1.5, cx + 13, hy + 2)), c: [W0], flat: 0, th: .4 },
    ] : [
      { p: many(ell(cx - 9, hy - 2, 5, 6), ell(cx + 8, hy - 2, 5, 6)), c: ['#c3c9ec', W0], k: 5, b: .25 },
      { p: many(ell(cx - 11 + look, hy - .8, 2.3, 3.2), ell(cx + 6 + look, hy - .8, 2.3, 3.2)), c: ['#1a1230'], flat: 0 },
      { p: many(ell(cx - 11.8 + look, hy - 2.2, .9, 1), ell(cx + 5.2 + look, hy - 2.2, .9, 1)), c: [W0], flat: 0 },
      { p: many(curve(1.1, cx - 14, hy - 9, cx - 10, hy - 12, cx - 5.5, hy - 10.4), curve(1.1, cx + 4.5, hy - 10.4, cx + 9, hy - 12, cx + 13, hy - 9)), c: ['#1a1230'], flat: 0, th: .3 },
    ]),
    { p: curve(1.2, cx - 4, hy + 6.8, cx - 2.5, hy + 5.2, cx - 1, hy + 6.8, cx + .5, hy + 8.4, cx + 2, hy + 6.8), c: ['#1a1230'], flat: 0, th: .3 },
    /* びんの口（手前） */
    { p: g => { g.beginPath(); g.ellipse(cx, Y - 3, 16, 4, 0, 0, Math.PI); g.ellipse(cx, Y - .4, 16, 4, 0, Math.PI, 0, true); g.fill(); }, c: ['#2c9aa8', '#7fdcd8', '#e9fffb'], k: 2, ol: true, b: .15 },
    /* コルクのぼうし */
    { p: at(cx + 6, hy - 16.5, .32, poly(-6.4, 0, 6.4, 0, 5, -7.5, -5, -7.5)), c: R.wood, k: 4, ol: true },
    /* 腕と人さし指 */
    { p: many(curve(5.2, cx - 20, hy + 6, cx - 21, hy + 14, cx - 10 - f, hy + 13.4), curve(5.2, cx + 20, hy + 6, cx + 21, hy + 14, cx + 10 + f, hy + 13.4)), c: R.ink.slice(2), k: 3.4, ol: '#1a1230' },
    { p: many(stroke(2.9, cx - 8 - f, hy + 12.4, cx - 2 - f, hy + 12.4), stroke(2.9, cx + 8 + f, hy + 12.4, cx + 2 + f, hy + 12.4)), c: ['#c9aef7', '#efe4ff'], k: 2, ol: '#1a1230' },
  ]);
}

/* ---- ボツ：没原稿のおばけ ---- */
const BOTSU = ['...#..#.#', '...#..#.#', '#######..#..#..#', '...#.....#..#..#', '.#.#.#.........#', '#..#..#.......#.', '...#.........#..', '..##.......##...'];
function drawBotsu(t) {
  const s = Math.sin(t * TAU), c = Math.cos(t * TAU), W = 68, H = 72, cx = 34, y0 = 9 + s * 2;
  const hem = []; for (let i = 0; i <= 8; i++) { const x = cx + 25 - i * 6.2, y = y0 + 53 + (i & 1 ? 7 : 0) + Math.sin(t * TAU + i * 1.1) * 2.4; hem.push([x, y]); }
  const grid = (x, y, i) => { if (i < 1) return i; const gx = x - (cx - 24), gy = y - (y0 | 0); const wob = Math.round(Math.sin(gy * .16 + t * TAU) * 1.3); return ((gx + wob) % 7 === 0 || gy % 9 === 0) ? '#8fd0c4' : i; };
  return forge(W, H, [
    { p: g => { g.beginPath(); g.moveTo(cx - 2, y0 - 5); g.bezierCurveTo(cx + 20, y0 - 5, cx + 23, y0 + 14, cx + 22, y0 + 30); g.lineTo(hem[0][0], hem[0][1]); hem.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(cx - 23, y0 + 30); g.bezierCurveTo(cx - 24, y0 + 12, cx - 19, y0 - 5, cx - 2, y0 - 5); g.closePath(); g.fill(); }, c: R.paper, k: 13, d: .2, tex: grid },
    { p: many(curve(7, cx - 19, y0 + 24, cx - 29, y0 + 28 + c * 2, cx - 27, y0 + 38 + s * 3), curve(7, cx + 19, y0 + 24, cx + 29, y0 + 28 - c * 2, cx + 27, y0 + 38 - s * 3)), c: R.paper, k: 4, ol: '#7f89b8' },
    /* めくれた角 */
    { p: poly(cx + 5, y0 - 5, cx + 20, y0 + 1, cx + 21, y0 + 11), c: ['#8f9ac6', '#b9c3e2'], k: 6, ol: '#7f89b8' },
    /* 顔 */
    { p: many(ell(cx - 9, y0 + 17, 4.6, 6.4, .16), ell(cx + 8, y0 + 17, 4.6, 6.4, -.16)), c: [INK], flat: 0 },
    { p: many(ell(cx - 8, y0 + 18.6, 1.5, 1.8), ell(cx + 9, y0 + 18.6, 1.5, 1.8)), c: ['#8be3ff'], flat: 0 },
    { p: ell(cx - 1, y0 + 29.5, 4.2, 4.6 + s), c: [INK, '#5b3e96'], k: 4 },
    { p: many(stroke(1.6, cx - 9, y0 + 25, cx - 9, y0 + 31 + s), stroke(1.6, cx + 8, y0 + 25, cx + 8, y0 + 30 - s)), c: ['#58b7e8'], flat: 0 },
    /* 朱印 */
    { p: g => { const Y = Math.round(y0 + 37), X = Math.round(cx - 12); g.fillRect(X, Y, 24, 2); g.fillRect(X, Y + 12, 24, 2); g.fillRect(X, Y, 2, 14); g.fillRect(X + 22, Y, 2, 14); }, c: ['#ee3b24'], flat: 0 },
    { p: dots(BOTSU, cx - 8, Math.round(y0 + 37) + 3), c: ['#ee3b24'], flat: 0 },
  ], { outline: '#3a2f66' });
}

/* ---- シメキリ：時計の針の鎌をもつカマキリ ---- */
function drawShime(t, strike = 0) {
  const s = Math.sin(t * TAU), W = 128, H = 92, cx = 64, by = 88, sw = strike;
  const ar = (x, y, side, r) => many( /* 鎌＝時計の針 */
    at(x, y, r, many(poly(-2.4, 0, 2.4, 0, 3.4, -23, 0, -31, -3.4, -23)), 1));
  const aL = -.52 + s * .06 - sw * .55, aR = .42 - s * .06 + sw * 1.05;
  return forge(W, H, [
    /* 羽（燕尾服ふう） */
    { p: many(blob(cx - 6, 42, cx - 22, 48, cx - 30, 64, cx - 27, by - 4, cx - 16, by - 8, cx - 8, 70, cx - 6, 42), blob(cx + 6, 42, cx + 22, 48, cx + 30, 64, cx + 27, by - 4, cx + 16, by - 8, cx + 8, 70, cx + 6, 42)), c: ['#2b2140', '#3d3468', '#565098', '#7f86d8'], k: 8 },
    /* 脚 */
    { p: many(curve(2.6, cx - 6, 64, cx - 22, 62, cx - 26, by), curve(2.6, cx + 6, 64, cx + 22, 62, cx + 26, by), curve(2.6, cx - 3, 68, cx - 12, 70, cx - 14, by), curve(2.6, cx + 3, 68, cx + 12, 70, cx + 14, by)), c: R.leaf, k: 2, ol: true },
    /* 胴 */
    { p: blob(cx, 34, cx + 12, 38, cx + 13, 60, cx, 78, cx - 13, 60, cx - 12, 38, cx, 34), c: R.leaf, k: 9, ol: true, tex: (x, y, i) => (y > 62 && y % 5 === 0) ? 0 : i },
    /* 胸の時計 */
    { p: ell(cx, 51, 10, 10), c: R.gold, k: 3, ol: true },
    { p: ell(cx, 51, 7.6, 7.6), c: ['#cdd6ec', W0], k: 7, b: .3 },
    { p: g => { for (let i = 0; i < 12; i += 3) { const a = i / 12 * TAU; g.fillRect(cx + Math.sin(a) * 6 - .5, 51 - Math.cos(a) * 6 - .5, 1.2, 1.2); } }, c: [INK], flat: 0 },
    { p: many(at(cx, 51, -.35 + sw * .4, stroke(1.3, 0, 0, 0, -6)), at(cx, 51, -1.4, stroke(1.6, 0, 0, 0, -4))), c: ['#ee3b24'], flat: 0, th: .34 },
    /* 蝶ネクタイ */
    { p: many(poly(cx, 38, cx - 8, 34.5, cx - 8, 42), poly(cx, 38, cx + 8, 34.5, cx + 8, 42)), c: R.red, k: 3, ol: true },
    { p: ell(cx, 38, 1.8, 1.8), c: ['#ff7a52'], flat: 0 },
    /* 腕 */
    { p: many(curve(4.6, cx - 9, 43, cx - 24, 46, cx - 25 - s, 34 + sw * 4), curve(4.6, cx + 9, 43, cx + 24, 46, cx + 25 + s, 34 + sw * 6)), c: R.leaf, k: 3, ol: true },
    { p: many(ar(cx - 25 - s, 35 + sw * 4, -1, aL), ar(cx + 25 + s, 35 + sw * 6, 1, aR)), c: ['#8f9ac6', '#cdd6ec', W0], k: 4, ol: true },
    { p: many(ell(cx - 25 - s, 35 + sw * 4, 3.2, 3.2), ell(cx + 25 + s, 35 + sw * 6, 3.2, 3.2)), c: R.gold, k: 3, ol: true },
    /* 触角 */
    { p: many(curve(1.2, cx - 5, 14, cx - 12, 4, cx - 21, 5 + s * 1.5), curve(1.2, cx + 5, 14, cx + 12, 4, cx + 21, 5 - s * 1.5)), c: ['#2c8a5c', '#5fbd55'], k: 1.5, th: .3 },
    /* 頭 */
    { p: blob(cx, 33, cx - 6, 31, cx - 17, 20, cx - 16, 13, cx - 8, 11, cx + 8, 11, cx + 16, 13, cx + 17, 20, cx + 6, 31, cx, 33), c: R.leaf, k: 8, ol: true },
    { p: many(ell(cx - 12, 16, 6.2, 7, .3), ell(cx + 12, 16, 6.2, 7, -.3)), c: ['#e8942a', '#ffc83a', '#fff0a0', W0], k: 6, ol: true },
    { p: many(ell(cx - 11 + s * .7, 17.5, 1.7, 2.6), ell(cx + 11 + s * .7, 17.5, 1.7, 2.6)), c: [INK], flat: 0 },
    { p: many(stroke(1.8, cx - 17, 9.5, cx - 7, 12.5), stroke(1.8, cx + 17, 9.5, cx + 7, 12.5)), c: [INK], flat: 0, th: .4 },
    { p: poly(cx - 3, 26, cx + 3, 26, cx, 29.5), c: ['#8f1a35'], flat: 0 },
  ]);
}

/* ---- オシマイ：ものがたりの最後にだけあらわれる「。」 ---- */
function drawOshi(t, sad = 0) {
  const s = Math.sin(t * TAU), c = Math.cos(t * TAU), W = 128, H = 124, cx = 64, hy = 46 + s * 1.4, by = 119;
  const hemL = [], n = 14; for (let i = 0; i <= n; i++) { const u = i / n; hemL.push([cx + 46 - 92 * u + Math.sin(t * TAU + i * 1.7) * 2.5, by - (i & 1 ? 0 : 7) - Math.sin(u * Math.PI) * -3 + Math.sin(t * TAU + i * .9) * 2]); }
  return forge(W, H, [
    /* 句点の輪（筆でかいた円） */
    { p: g => { for (let i = 0; i < 90; i++) { const u = i / 90, a = -1.15 + u * (TAU * .965) + t * .0, r = 35.5 + Math.sin(a * 2 + 1) * .7, w = 5.6 * (1 - u * .72) + Math.sin(i * .5) * .35; g.beginPath(); g.arc(cx + Math.cos(a) * r, hy - 3 + Math.sin(a) * r, w * .5 + .8, 0, TAU); g.fill(); } }, c: ['#ffd9c4', '#fff3ea', W0], k: 4, b: .2 },
    /* 外套 */
    { p: g => { g.beginPath(); g.moveTo(cx, hy + 2); g.bezierCurveTo(cx + 20, hy + 6, cx + 27, hy + 20, cx + 31, hy + 34); g.bezierCurveTo(cx + 36, 86, cx + 44, 98, hemL[0][0], hemL[0][1]); hemL.forEach(p => g.lineTo(p[0], p[1])); g.bezierCurveTo(cx - 44, 98, cx - 36, 86, cx - 31, hy + 34); g.bezierCurveTo(cx - 27, hy + 20, cx - 20, hy + 6, cx, hy + 2); g.closePath(); g.fill(); }, c: ['#160e2a', '#221736', '#33245a', '#4a3378'], k: 15, d: .24, rim: { c: '#ff9a72', dx: -1, f: (x, y) => y > hy + 14 && y < by - 10 } },
    /* 前あわせのひだ */
    { p: many(curve(1.4, cx - 9, hy + 32, cx - 15, 88, cx - 21, by - 6), curve(1.4, cx + 9, hy + 32, cx + 15, 88, cx + 21, by - 6), curve(1.4, cx, hy + 34, cx + 1, 90, cx - 1, by - 4)), c: ['#0f0920'], flat: 0, th: .34 },
    /* 本のえり */
    { p: many(blob(cx, hy + 33, cx - 12, hy + 24, cx - 24, hy + 24, cx - 30, hy + 29, cx - 31, hy + 19, cx - 24, hy + 10, cx - 13, hy + 9, cx - 11, hy + 20, cx - 6, hy + 27, cx, hy + 33), blob(cx, hy + 33, cx + 12, hy + 24, cx + 24, hy + 24, cx + 30, hy + 29, cx + 31, hy + 19, cx + 24, hy + 10, cx + 13, hy + 9, cx + 11, hy + 20, cx + 6, hy + 27, cx, hy + 33)), c: ['#b98fb8', '#e9d3e6', W0], k: 5, ol: '#160e2a', tex: (x, y, i) => (Math.round(y + Math.abs(x - cx) * .32) % 3 === 0 && i > 0) ? '#c7a9cf' : i },
    /* 頭巾 */
    { p: blob(cx, hy - 24, cx + 17, hy - 22, cx + 21, hy - 4, cx + 15, hy + 14, cx + 9, hy + 24, cx - 9, hy + 24, cx - 15, hy + 14, cx - 21, hy - 4, cx - 17, hy - 22, cx, hy - 24), c: ['#160e2a', '#221736', '#33245a', '#553a86'], k: 11, ol: '#0f0920', d: .22, rim: { c: '#ff9a72', dx: -1, f: (x, y) => y > hy - 18 } },
    { p: blob(cx, hy - 15, cx + 12, hy - 14, cx + 14, hy, cx + 10, hy + 11, cx + 6, hy + 18, cx - 6, hy + 18, cx - 10, hy + 11, cx - 14, hy, cx - 12, hy - 14, cx, hy - 15), c: ['#080414'], flat: 0 },
    /* 目 */
    sad ? { p: many(curve(2.2, cx - 9, hy + 1, cx - 6, hy - 2, cx - 3, hy + 1), curve(2.2, cx + 3, hy + 1, cx + 6, hy - 2, cx + 9, hy + 1)), c: [W0], flat: 0, th: .4 }
      : { p: many(poly(cx - 10, hy - 3.4, cx - 2.6, hy + .6, cx - 3.6, hy + 3, cx - 9, hy + 2.4), poly(cx + 10, hy - 3.4, cx + 2.6, hy + .6, cx + 3.6, hy + 3, cx + 9, hy + 2.4)), c: [W0], flat: 0, th: .4 },
    /* 両手 */
    { p: many(curve(6.5, cx - 27, hy + 38, cx - 45, hy + 44 + c * 1.5, cx - 48, hy + 30 + s * 2), curve(6.5, cx + 27, hy + 38, cx + 45, hy + 44 - c * 1.5, cx + 48, hy + 30 - s * 2)), c: ['#160e2a', '#221736', '#43306b'], k: 4, ol: '#0f0920' },
    { p: many(...[-1, 1].map(d => many(...[-.55, -.1, .35, .8].map((a, i) => stroke(1.9, cx + d * 48, hy + 29 + s * 2 * -d, cx + d * (48 + Math.sin(a) * 11), hy + 29 + s * 2 * -d - Math.cos(a) * 11))))), c: ['#e9d3e6', W0], k: 1.6, ol: '#0f0920', th: .4 },
    /* しおり（ひも） */
    { p: curve(2.2, cx + 2, hy + 32, cx + 6 + s * 2, hy + 46, cx + 1 - s * 3, hy + 60), c: R.red, k: 1.6, ol: '#0f0920' },
  ], { outline: '#160e2a' });
}

/* ---- 勇者（うしろ姿）---- */
function drawHeroBack(t, pose = 0) { /* pose 0:待機 1:ふりかぶり 2:ふりぬき 3:ひざをつく 4:いのり */
  const s = Math.sin(t * TAU), W = 88, H = 76, cx = 36, by = 70, dn = pose === 3 ? 9 : 0, hy = 36 + s * .8 + dn + (pose === 2 ? 2 : 0), lean = pose === 2 ? 4 : pose === 1 ? -3 : 0;
  const pr = pose === 1 ? .12 : pose === 2 ? 1.25 : pose === 3 ? 1.9 : pose === 4 ? .02 : .5, px = cx + (pose === 4 ? 12 : pose === 1 ? 20 : 13) + lean, py = hy + (pose === 1 ? 5 : pose === 2 ? 22 : 23);
  const pencil = [
    { p: at(px, py, pr, poly(-3.6, 12, 3.6, 12, 3.6, -20, -3.6, -20)), c: R.red, k: 4, ol: true, tex: (x, y, i) => i },
    { p: at(px, py, pr, poly(-3.6, 17, 3.6, 17, 3.6, 12, -3.6, 12)), c: ['#8f9ac6', W0], k: 3 },
    { p: at(px, py, pr, poly(-3.6, -20, 3.6, -20, 0, -31)), c: R.wood, k: 4, ol: true },
    { p: at(px, py, pr, poly(-1.5, -26.5, 1.5, -26.5, 0, -31.5)), c: ['#c92a2f', '#ee3b24'], k: 2 },
  ];
  return forge(W, H, [
    { p: many(ell(cx - 6 + lean * .3, by - 2, 5, 3.6), ell(cx + 6 + lean * .3, by - 2, 5, 3.6)), c: ['#4a2f3d', '#7a4030', '#b5683c'], k: 3 },
    pose === 3 ? null : { p: many(stroke(5, cx - 5, by - 12, cx - 6, by - 4), stroke(5, cx + 5, by - 12, cx + 6, by - 4)), c: ['#3a2f66', '#565098'], k: 3 },
    /* 服 */
    { p: blob(cx - 9 + lean, hy + 9, cx + 9 + lean, hy + 6, cx + 13 + lean, hy + 14, cx + 12 + lean * .5, by - 8, cx + 6, by - 5, cx - 6, by - 5, cx - 12 + lean * .5, by - 8, cx - 13 + lean, hy + 14, cx - 12 + lean, hy + 10, cx - 9 + lean, hy + 9), c: R.teal, k: 9, ol: true },
    { p: stroke(3, cx - 11 + lean * .6, by - 14, cx + 11 + lean * .6, by - 14), c: ['#7a4030', '#b5683c', '#f8c06a'], k: 2, ol: true },
    ...(pose === 4 ? pencil : []),
    /* 左手 */
    { p: curve(5, cx - 11 + lean, hy + 14, cx - 17 + lean, hy + 18, cx - 14 + lean, hy + 24), c: R.teal, k: 3, ol: true },
    { p: ell(cx - 14 + lean, hy + 25, 3, 3), c: R.skin, k: 3, ol: true },
    ...(pose !== 4 ? pencil : []),
    /* 右手 */
    { p: curve(5, cx + 10 + lean, hy + 14, cx + 16 + lean, hy + 17, px - .5, py - 2), c: R.teal, k: 3, ol: true },
    { p: ell(px, py + 1, 3.4, 3.4), c: R.skin, k: 3, ol: true },
    /* 頭 */
    { p: ell(cx - 14.5 + lean * 1.3, hy + 1, 3, 4), c: R.skin, k: 3, ol: true },
    { p: ell(cx + 14.5 + lean * 1.3, hy + 1, 3, 4), c: R.skin, k: 3, ol: true },
    { p: many(ell(cx + lean * 1.3, hy - 3, 15.5, 14.6), poly(cx - 14 + lean * 1.3, hy + 2, cx - 10 + lean * 1.3, hy + 13, cx - 5 + lean * 1.3, hy + 8, cx + lean * 1.3, hy + 14, cx + 5 + lean * 1.3, hy + 8, cx + 10 + lean * 1.3, hy + 13, cx + 14 + lean * 1.3, hy + 2), poly(cx + lean * 1.3 - 5, hy - 15, cx + lean * 1.3 + 3 + s, hy - 25, cx + lean * 1.3 + 6, hy - 14)), c: R.hair, k: 11, ol: true, d: .2 },
    /* 赤いマフラー */
    { p: blob(cx - 11 + lean, hy + 10, cx - 4 + lean, hy + 14, cx + 4 + lean, hy + 14, cx + 11 + lean, hy + 10, cx + 13 + lean, hy + 14, cx + 9 + lean, hy + 18, cx + lean, hy + 18, cx - 9 + lean, hy + 18, cx - 13 + lean, hy + 14, cx - 11 + lean, hy + 10), c: R.red, k: 4, ol: true },
    { p: blob(cx - 7 + lean, hy + 14, cx - 15 + lean, hy + 17, cx - 18 + lean - s * 2, hy + 24, cx - 24 + lean, hy + 25 + s * 3, cx - 19 + lean, hy + 29 + s * 2, cx - 10 + lean, hy + 26, cx - 5 + lean, hy + 18, cx - 5 + lean, hy + 16, cx - 6 + lean, hy + 15, cx - 7 + lean, hy + 14), c: R.red, k: 4, ol: true },
  ]);
}
