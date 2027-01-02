/* ============================================================
   art-ui : 机・題字・ポチ・はんこ・ボタンの絵
   舞台の絵と おなじ粒の ドットで描き、fit() が決めた大きさ（--u）で CSS にわたす
   ============================================================ */

/* ---- 題字 ----  解星特ミン ExtraBold(OFL) を ドットに起こしたもの。1行 = 16進。大きさちがいで 3つ */
const LOGO = {
  30: { ま:'00030000000fc000000fc0000003c0000003c0000003c0000003f00000c3f80000fff800007ff000003fff0000079f8008038f800c03ff8007ffff0007fffc0001fff000007fc0000003c0000003c0000003c00000ffe00003fff800078ffe000703ff800707ff8003ffffc001ffc7c000ff8380001c0000', だ:'000001c0007000f000fc0c78007c0f38003c07380038078000780300007e0000407f00007ffe1f803ffc7fe03ff81fe00fe007e000c00fe000d0000001f0000001e0000003e0000003c0000003c2000007820000078300000f8380001f03e3e01f03fff03f01fff03e00fff01e003fe01e00000008000000', を:'00100000007c0000003c0000003f8000003fc000003fc000107fc0001fff00001ffc000007f00f8000e01fe000e031e001f061f003fcc7f0079d9fe00f0fffe01f0ffe003e1fe0003e1f00003e3e00001c7e000000de000000de000001ce000001c0100001fffc0000fffc00007ffc00003ff8000003c000', お:'000000000000000001e0000001f0000000f8000000f0000000f0000000ff07c000ff9ff000ff3ff823ff21fc3ffe00fc3ff800780fe0003000e0fe0000e7ff8000fe0fc000f807c000f007e003e007e027e007e07f7407e0fe760fc0fff3ffc07df3ff8079f1fe0001f0100000e000000000000000000000', さ:'00060000001f0000001f0000003fc000001e7f00001e3f80000f1f801807ff001e03fe000ffffc000ffff80007fff80001ff3e0000001f0000000f0000000f8000000fc0003fffc000707fe000e01fe001c007e001e003c001e0010001f8000001fff00000fffc0000fffc00007ffc00001ff8000001c000', な:'00100000007c0000007c0000003c0000003f8000003f8000307f80003fff3f001ffe7fc00ff807e003e003f000ec0ff001f83ff001f061e003e0e00007c0e0000f80e0001f80e0001f00e0003f00e0003e0ff0003e3ff8001c7ffe000061ff000060ff800061ffc0007ff7c0003ff7c0001fe38000030000', い:'00000000000000000000000000000000780000003c0000003e0000003f0000003f0000001f001f001f00ffc01e000ff01e0003f81e0001f81e0801f81e1800fc1e3000fc1e3000f81e7000781ee000200fe000000fe0000007f0000007f0000003f8000000f0000000000000000000000000000000000000', で:'000000000000000000001c000000ff800007ffc0003fffc063ffff80ffff80007fe700f07f8600783e0c073c001c03b8001c0380001c0380003c0000003c0000003c0000003c0000003c0000003c0000003c0000003e0000003ff000001ffc00000ffe000007ff000003fe00000038000000000000000000' },
  24: { ま:'001800003c00003e00001e00000e00000f8001ff8001ff0000ffe0001cf0000df00fffe00fffc003fe00001c00000e00001e0003ff000fffc00c1ff00e3ff007fef803fc78007000', だ:'00001801c01e03e0fe00e07600e07001e02001f00067f1f07fe3f83f807c0300fc0300000380000780000700000f10000e10001e18001e1c303c1ffc3c0ffc3c07fc380060100000', を:'00c00001e00000f00000fc0000fc003ffc001ff0000f80f00181f803003c07e43c0e6dfc1e7ff83c7f803c7c0038f00039f00003700003700003000003ff8003ffc001ff80003e00', お:'00000000000007800003c00001c00001f00001f8fc01f9fe27f83f3ff01f3fc00e0187c001bff001e0f803c0780780785f80787f80f8ff99f87fdff0738fe0038000000000000000', さ:'00300000780000fc000077e00071f00039f0181fe01fffc00fff8007ff8000c1e00000e00000f0003cf801fff80381f803007803803003c00003ff0003ff8001ffc000ff80000e00', な:'00400001e00000e00000fc0000fc0033fc003ffbf01fe0f803807c03e1fc03c33c0786000f06001e06003e06003c07003c7f0038ffc0019fe00187f0018ff801ff7800fe78001c00', い:'0000000000000000007000007800003c00003c00003c01e03c07f83c007c3c003e38001e38401f38c01f1d801e1d80041f80001f80000fc00007c000038000000000000000000000', で:'0000000000000003f0001ff801fff8fffe00ff98187e300e38306700607600603000e00000e00000e00000e00000e00000f00000f80000ffc0007fe0003fe0000fc0000000000000' },
  20: { ま:'0060000f000070000300003c007fc003f8000f70003781eff00ffe007f00003000030007f800ffe0187f80fff807f3801c00', だ:'0000c0780e03836038300381003c007fcf87f9fc1e03c06008070000e0000e0001c4001c6003c718383fc783fe380fc30000', を:'0180003c0001f0001f003ff003fc000f0780601c0781e0de7c1cff838f8079e0033c0007c0004c00061c007fe003fe000f80', お:'0000006000070000700003c0003e7e07eff7fc0f3f8060e1e003ff80383c0703c1f03cffc7cff7f8773f0271c00600000000', さ:'00c0001e0001f8001cf020ef0307f01ffe01ffc007ce0000700007801ffc030fc0603c060180700007fc007fe003fc000780', な:'018000380001e0001f0067e003fcf81f03c0783e070fc0e1801e1803c3803838078f8033fe0033f0023f803ffc01fb800f00', い:'000000000000000700007800038000380f83807c3801e3880f3980f3900f3b0063f0001f0001f0000f000000000000000000', で:'0000000000003f801ff8fff90ffe0c7cc263083f018180181001800038000380003c0001e0001fe000ff0007f00000000000' },
};
/* 原稿用紙に 縦書きの題字。▼のマスは あけておき、ボタンを 重ねる（x,y = そのマスのまんなか） */
function logoPic(n) {
  const c = n + 4, m = 6, gap = 3, W = 3 * c + 2 * gap + m * 2, H = 5 * c + m * 2, k = mkc(W + 2, H + 6), g = k.getContext('2d'), R = (q, x, y, w, h) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  R('rgba(13,8,24,.32)', 1, 5, W + 1, H + 1); R(INK, 1, 0, W, H + 2); R(INK, 0, 1, W + 2, H); R('#fffdf6', 1, 1, W, H); R('#e4dcea', 1, H, W, 1); R('#e4dcea', W, 1, 1, H);
  let px = 0; ['まだ', '▼を', 'おさないで'].forEach((t, i) => {
    const x0 = 1 + W - m - (i + 1) * c - i * gap, y0 = 1 + m; g.fillStyle = '#b9ded4'; for (let r = 0; r <= 5; r++) g.fillRect(x0, y0 + Math.min(r * c, 5 * c - 1), c, 1); g.fillRect(x0, y0, 1, 5 * c); g.fillRect(x0 + c - 1, y0, 1, 5 * c);
    [...t].forEach((ch, r) => { if (ch === '▼') { px = x0 + c / 2; return; } const s = LOGO[n][ch], w = Math.ceil(n / 4); g.fillStyle = INK; for (let y = 0; y < n; y++) { const v = parseInt(s.substr(y * w, w), 16); for (let x = 0; x < n; x++) if (v & 1 << (w * 4 - 1 - x)) g.fillRect(x0 + 2 + x, y0 + r * c + 2 + y, 1, 1); } });
  });
  return { k, x: px, y: 1 + m + c / 2, c };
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
  const n = 20, c = 21, k = mkc(c * 5 + 2, c * 2 + 4), g = k.getContext('2d'); ['まだ▼を', 'おさないで'].forEach((t, r) => { const a = [...t], x0 = r ? 1 : 12; a.forEach((ch, i) => { const X = x0 + i * c, Y = r * (c + 2); if (ch === '▼') { g.drawImage(pochiPic(), X - 4, Y + 1); return; } const s = LOGO[n][ch], w = 5; g.fillStyle = INK; for (let y = 0; y < n; y++) { const v = parseInt(s.substr(y * w, w), 16); for (let x = 0; x < n; x++) if (v & 1 << (19 - x)) g.fillRect(X + x, Y + y, 1, 1); } }); });
  k.style.width = `calc(var(--u)*${k.width})`; return k;
}

/* CSS へ わたす（画素ぴったりに 引きのばしてから わたすので、ぼけない） */
const big = (c, U) => { const k = mkc(c.width * U, c.height * U), g = k.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, k.width, k.height); return `url(${k.toDataURL()})`; };
const Skin = { U: 0, area: '' };
function skin(U, area) {
  const st = document.documentElement.style; if (U !== Skin.U) { for (const k in UI) st.setProperty('--i-' + k, big(spr(UI[k], { ...P, x: '#d3c9e0' }), U)); st.setProperty('--i-halo', big(haloPic(), U)); }
  if (WOOD[area] && (U !== Skin.U || area !== Skin.area)) { const w = WOOD[area]; st.setProperty('--wood', big(woodPic(w), U)); w.forEach((c, i) => st.setProperty('--d' + i, c)); Skin.area = area; } Skin.U = U;
}
