/* ============================================================
   art-map : マップの人・物・地面
   ============================================================ */
const P = {
  '.': null, K: INK, k: '#4a3a66', w: '#fffefa', W: '#cdd6ec', G: '#8f9ac6',
  s: '#ffd2a8', S: '#f3ad82', o: '#ff8f9f',
  h: '#4a2f63', H: '#6d4690', L: '#9a6fc0',
  r: '#ee3b24', R: '#b3243a', q: '#ff7a52',
  t: '#35b3a6', T: '#1f7f86', u: '#8be3c4',
  y: '#ffc83a', Y: '#e8942a', z: '#fff0a0',
  b: '#7a4030', B: '#b5683c', n: '#e0a060',
  g: '#5fbd55', e: '#2c8a5c', l: '#bfe873',
  c: '#6fd0f0', C: '#2f8fd0', d: '#2a5aa8',
  p: '#ff9dbd', P: '#e0568a', v: '#8a68d8', V: '#5b3e96', D: '#1a1230',
};
const HERO = {
  d: ['......KK........', '.....KLHK.......', '....KKLHHKKK....', '...KLLLHHHHHK...', '..KLLHHHHHHHhK..', '..KLHHHHHHHHhK..', '..KHHsHHHsHHhK..', '..KHsssssssshK..', '.KsssKsssKsshsK.', '.KSssKsssKssSSK.', '..KsosssssosSK..', '...KKSssssSKK...', '...KrrrrrrrRK...', '..KqrrRRRRrrRK..', '..KtKttttttKTK..', '..KsKnYYYYbKSK..', '...KKTTKKTTKK...', '....KbbKKbbK....', '....KKK..KKK....'],
  u: ['......KK........', '.....KLHK.......', '....KKLHHKKK....', '...KLLLHHHHHK...', '..KLLLHHHHHHhK..', '..KLLHHHHHHHhK..', '..KLHHHHHHHHhK..', '..KHHHHHHHHhhK..', '.KsHHHHHHHhhhsK.', '.KSHHHHHHhhhhSK.', '..KhHHHHhhhhhK..', '...KhhhhhhhhKyK.', '...KrrrrrrrRYnK.', '..KqrRRRRRRRrRK.', '..KtKrttttrRKK..', '..KsKqRYYrRKSK..', '...KKTTKKTTKK...', '....KbbKKbbK....', '....KKK..KKK....'],
  s: ['.......KK.......', '......KLHK......', '....KKLHHKKK....', '...KLLHHHHHHK...', '..KLLHHHHHHHhK..', '..KLHHHHHHHHhK..', '..KHssHHHHHHhK..', '.KsssssHHHHhhK..', '.KsKsssHsHHhhK..', '.KsKsssSSHhhhK..', '.KsssossSshhK...', '..KKsssSSKKK....', '...KrrrrrrRKKK..', '..KqrrRRRRrrqrK.', '...KKtttTKKRRRK.', '...KstttTTKKKK..', '...KKTTTTTK.....', '....KbbbbbK.....', '....KKKKKKK.....'],
};
const HERO2 = {
  d: [...HERO.d.slice(0, 16), '...KKTTTKTKK....', '....KbbbKKK.....', '....KKKK........'],
  u: [...HERO.u.slice(0, 16), '....KKTKTTTKK...', '.....KKKbbbK....', '........KKKK....'],
  s: [...HERO.s.slice(0, 16), '..KKTTKKTTTKK...', '..KbbK..KbbbK...', '..KKK....KKKK...'],
};
/* 村人：頭の形・服の形・服の色を さしかえて使いまわす */
const BODY = {
  tunic: ['...KKaaaaaaKK...', '..KaKaaaaaAKAK..', '..KaKaaaaaAKAK..', '..KsKbbbbbbKSK..', '...KKaaaaaAKK...', '....KbbKKbbK....', '....KKK..KKK....'],
  dress: ['...KKaaaaaaKK...', '..KaKawwwwAKAK..', '..KsKawwwwAKSK..', '...KaawwwwaAK...', '..KaaawwwwaaAK..', '..KaaaaaaaaaAK..', '...KKKKKKKKKK...'],
  robe: ['...KKaaaaaaKK...', '..KaaKaaaaKaAK..', '..KaaaKssKaaAK..', '...KaaaKKaaAK...', '...KaaaaaaaAK...', '..KaaaaaaaaaAK..', '...KKKKKKKKKK...'],
  apron: ['...KKaaaaaaKK...', '..KaKBaaaaBKAK..', '..KaKBBBBBBKAK..', '..KsKBbbbbBKSK..', '...KKBBBBBBKK...', '....KbbKKbbK....', '....KKK..KKK....'],
  armor: ['..KKWKaaaaKGKK..', '..KWWKawwAKGGK..', '..KsKaawwaAKSK..', '...KKaawwaAKK...', '...KaaawwaaAK...', '....KGGKKGGK....', '....KKK..KKK....'],
  shawl: ['...KKaaaaaaKK...', '..KaaKwwwwKaAK..', '..KaaKwwwwKaAK..', '..KKsKwwwwKSKK..', '...KaawwwwaAK...', '...KaaaaaaaAK...', '...KKKKKKKKKK...'],
};
/* 門番のやり（右に 3ドットぶん つぎたす） */
const SPEAR = ['...', '.K.', 'KwK', 'KwK', 'KWK', '.K.', ...Array(12).fill('KnK')];
const HEADS = {
  bald: ['....KKKKKKKK....', '...KsssssssSK...', '..KssssssssssK..', '..KsssssssssSK..', '.KwssssssssssWK.', '.KwwKKsssKKswWK.', '.KwssKsssKsswWK.', '..KsswwwwwwsSK..', '..KKwwwwwwwwKK..', '...KwwwwwwwWK...', '....KwwwwwWK....'],
  girl: ['.....KKKKKK.....', '..KKKfffffFKKK..', '.KpPKffffffKPpK.', '.KPfffffffffFPK.', '..KfffFffFffFK..', '..KffsFssFsfFK..', '..KfsssssssfFK..', '..KfsKsssKssFK..', '..KfsKsssKssFK..', '...KsossssosK...', '....KKssssKK....'],
  gran: ['.....KKKK.......', '....KWwwWK......', '....KKWWKKKK....', '...KwwwwwwwWK...', '..KwwwWwwWwwWK..', '..KwssssssssWK..', '..KsKKsssKKsSK..', '..KsssKssKssSK..', '..KsossSSssoSK..', '...KssKKKKsSK...', '....KKssssKK....'],
  shop: ['....KKKKKKKK....', '...KyyyyyyyYK...', '..KyyyyyyyyyYK..', '..KYYYYYYYYYYK..', '..KbbssssssbbK..', '.KsbssssssssbsK.', '.KSssKsssKsssSK.', '..KssKsssKssSK..', '..KbbbbbbbbbbK..', '..KbbbSSSSbbbK..', '...KKbbbbbbKK...'],
  guard: ['......KKKK......', '....KKWwwWKK....', '...KWwwwwwWGK...', '..KWwwwwwwwWGK..', '..KWwwwwwwwWGK..', '..KGGGGGGGGGGK..', '.KsGsssssssGSsK.', '.KsssKsssKssSSK.', '..KssKsssKssSK..', '..KssssssssSSK..', '...KKsSSSSsKK...'],
  man: ['.....KKKKKK.....', '...KKfffffFKK...', '..KfffffffffFK..', '..KfffffffffFK..', '..KffFffFffFFK..', '..KfsFssFssfFK..', '.KsssssssssssSK.', '.KSssKsssKssSSK.', '..KssKsssKssSK..', '..KsossssssoSK..', '...KKssSSssKK...'],
  kid: ['................', '................', '.....KKKKKK.....', '...KKsssssSKK...', '..KsssssssssSK..', '..KsssssssssSK..', '.KwsKssssKsssWK.', '.KwsKssssKsssWK.', '..KsossssssoSK..', '..KsswwwwwwsSK..', '...KKwwwwwwKK...'],
  young: ['....KKKKKKKK....', '...KffffffffK...', '..KfffffffffFK..', '..KffffFffffFK..', '.KsfFsssssFfFsK.', '.KsKKsssssKKsSK.', '.KssKsssssKssSK.', '..KsssssssssSK..', '..KfsssssssfFK..', '..KffffffffFFK..', '...KKfffffFKK...'],
  sage: ['.....KKKKKK.....', '....KsssssSK....', '...KsssssssSK...', '...KsssssssSK...', '..KwwsssssswWK..', '.KwwwKKsKKwwwWK.', '.KwsssssssssSWK.', '.KwswwwwwwwwsWK.', '.KwwwwwwwwwwwWK.', '..KwwwwwwwwwWK..', '..KwwwwwwwwwWK..'],
};
function npc(head, cloth, cloth2, hair = '#4a2f63', hair2 = '#2b2140', body = BODY.tunic) {
  return spr([...HEADS[head], ...body], { ...P, a: cloth, A: cloth2, f: hair, F: hair2 });
}
const SAGEBODY = ['.KaKwwwwwwwWKaK.', '.KaKwwwwwwwWKAK.', '.KsKKwwwwwWKKSK.', '..KKaKwwwWKAKK..', '...KaaKwWKAAK...', '...KAAAKKAAAK...', '....KKKKKKKK....'];
const BABY = ['................', '................', '................', '................', '................', '.....KKKKKK.....', '...KKssnsssKK...', '..KsssssssssSK..', '..KsssssssssSK..', '.KssKssssKsssSK.', '.KssKssssKsssSK.', '..KsosswwssoSK..', '...KKsswwsSKK...', '..KwwKKKKKKwWK..', '..KswwwwwwwWSK..', '...KwwwwwwWWK...', '....KKKKKKKK....', '................'];
const CAT_S = ['................', '................', '................', '................', '................', '................', '................', '......KK..KK....', '....KKYyKKYyK...', '..KKyyyyyyyyyK..', '.KyyYYyyKyyKyK..', '.KyyyyyyyyoyyyK.', '.KYyyYYyyyyyyyK.', '.KYYyyyyyyyyYYK.', '..KKKKKKKKKKKK..', '................'];
const CAT_A = ['................', '................', '................', '................', '...KK...KK......', '..KyyK.KyyK..KK.', '..KyyyyyyyK.KyK.', '..KyKyyyKyK.KyK.', '..KyKywyKyK.KYK.', '..KyyyoyyyKKyYK.', '...KKyyyKKyyyK..', '...KyyYyyyYyYK..', '...KyyyyyyyyYK..', '...KyKKyyKKyYK..', '...KwK.KwK.KK...', '....K...K.......'];
const SIGN = ['................', '..KKKKKKKKKKKK..', '.KnnnnnnnnnnnBK.', '.KnKKnKKKnKKnBK.', '.KnnnnnnnnnnnBK.', '.KnKKKnKKnKKnBK.', '.KnnnnnnnnnnnBK.', '.KBBBBBBBBBBBBK.', '..KKKKKBBKKKKK..', '......KBbK......', '......KBbK......', '......KBbK......', '.....KKKKKK.....'];
const CHEST = ['................', '................', '................', '..KKKKKKKKKKKK..', '.KrrqqqqqqqqrRK.', '.KrrrrrrrrrrrRK.', '.KyyyyyyyyyyyYK.', '.KKKKKKyyKKKKKK.', '.KBBBBKzyKBBBbK.', '.KBBBBKKKKBBBbK.', '.KBBBBBBBBBBBbK.', '.KyyyyyyyyyyyYK.', '..KKKKKKKKKKKK..'];
const CHEST_O = ['..KKKKKKKKKKKK..', '.KrrqqqqqqqqrRK.', '.KrRRRRRRRRRRRK.', '.KyDDDDDDDDDDYK.', '.KDDDDDDDDDDDDK.', '.KDDDDDDDDDDDDK.', '.KyyyyyyyyyyyYK.', '.KKKKKKyyKKKKKK.', '.KBBBBKzyKBBBbK.', '.KBBBBKKKKBBBbK.', '.KBBBBBBBBBBBbK.', '.KyyyyyyyyyyyYK.', '..KKKKKKKKKKKK..'];
const POT = ['....u..u........', '......u..u......', '....u...u.......', '..KKKKKKKKKKKK..', '.KVvvlvvvvlvvVK.', '.KkKKKKKKKKKKKK.', '..KkkkkkkkkkKK..', '.KKkkkkkkkkkKKK.', '.KKkkGkkkkkkKKK.', '..KkkkkkkkkkKK..', '...KKkkkkkkKK...', '..KqKKKKKKKKyK..', '..KyqryqryqqrK..', '...KKKKKKKKKK...'];
const BOOK = ['................', '.KKKKKKK.KKKKKK.', 'KwwwwwwWKwwwwwWK', 'KwKKKKwWKwKKKwWK', 'KwwwwwwWKwwwwwWK', 'KwKKKKwWKwKKKwWK', 'KwwwwwwWKwwwwwWK', 'KwKKKwwWKwrrwwWK', 'KRKKKKKWKWKKKKRK', '.KRRRRRKKKRRRRK.', '..KKKKKKKKKKKK..', '....KGWWWWGK....', '....KGWWWWGK....', '...KGGWWWWGGK...', '..KGGGGGGGGGGK..', '..KKKKKKKKKKKK..'];
const FLOW = [['.p.', 'pyp', '.p.', '.e.'], ['.w.', 'wyw', '.w.', '.e.'], ['.q.', 'qzq', '.q.', '.e.'], ['.c.', 'cwc', '.c.', '.e.']];
/* ちいさいオシマイ */
const OSHI_S = ['....KKKKKKKK....', '..KKwwwKKwwwKK..', '.KwwKK....KKwwK.', '.KwK.KKKKKK.KwK.', 'KwK.KVVVVkkK.KwK', 'KwKKVVDDDDkkKKwK', 'KwKKVDwDDwDkKKwK', 'KwKKVDwDDwDkKKwK', '.KwKVDDDDDDkKwK.', '.KwwKKDDDDKKwwK.', '..KwWwKKKKwWwK..', '..KwWWwKKwWWwK..', '..KKKkwRRwkKKK..', '.KwKVVkRRkVkKwK.', '..KKVVkRkVVkKK..', '...KVkkkkkkkK...', '...KKkKKkKKkK...', '.....K..K..K....'];
const SP = {};
function buildMapSprites() {
  for (const d of 'dus') { SP['h' + d + 0] = spr(HERO[d], P); SP['h' + d + 1] = spr(HERO2[d], P); }
  SP.hr0 = flip(SP.hs0); SP.hr1 = flip(SP.hs1);
  SP.osa = npc('bald', '#8a68d8', '#5b3e96', 0, 0, BODY.robe);
  SP.osaBaby = spr(BABY, P);
  SP.osaKid = npc('kid', '#8a68d8', '#5b3e96');
  SP.osaYoung = npc('young', '#8a68d8', '#5b3e96', '#b5683c', '#7a4030', BODY.robe);
  SP.osaSage = npc('sage', '#8a68d8', '#5b3e96', 0, 0, SAGEBODY);
  SP.osaStone = spr([...HEADS.sage, ...SAGEBODY], { ...P, s: '#b9c3e2', S: '#8f9ac6', w: '#eef2fb', W: '#b9c3e2', a: '#8f9ac6', A: '#6f79a8' });
  SP.hana = npc('girl', '#ff9dbd', '#e0568a', '#b5683c', '#7a4030', BODY.dress);
  SP.baba = npc('gran', '#35b3a6', '#1f7f86', 0, 0, BODY.shawl);
  SP.shop = npc('shop', '#fffefa', '#cdd6ec', 0, 0, BODY.apron);
  SP.mon = spr([...HEADS.guard, ...BODY.armor].map((r, i) => r + SPEAR[i]), { ...P, a: '#2f8fd0', A: '#2a5aa8' });
  const cl = [['#ff7a52', '#c92a2f'], ['#ffc83a', '#e8942a'], ['#6fd0f0', '#2f8fd0'], ['#5fbd55', '#2c8a5c'], ['#c9aef7', '#8a68d8'], ['#fffefa', '#cdd6ec']], hr = [['#4a2f63', '#2b2140'], ['#b5683c', '#7a4030'], ['#ffc83a', '#e8942a'], ['#7a4030', '#4a2f3d']];
  SP.vill = []; for (let i = 0; i < 16; i++) { const a = cl[i % 6], b = hr[(i * 7 >> 1) % 4]; const hd = i % 3 === 1 ? 'girl' : i % 5 === 4 ? 'bald' : 'man'; SP.vill.push(npc(hd, a[0], a[1], b[0], b[1], BODY[hd === 'girl' ? 'dress' : hd === 'bald' ? 'robe' : 'tunic'])); }
  SP.tamaS = spr(CAT_S, P); SP.tama = spr(CAT_A, P); SP.tamaR = flip(SP.tama);
  SP.sign = spr(SIGN, P); SP.chest = spr(CHEST, P); SP.chestO = spr(CHEST_O, P); SP.pot = spr(POT, P); SP.book = spr(BOOK, P);
  SP.flow = FLOW.map(f => spr(f, P)); SP.oshiS = spr(OSHI_S, P);
}
function buildMinis() {
  SP.mojiS = shrink(drawMoji(0), 26); SP.botsuS = shrink(drawBotsu(0), 26); SP.shimeS = shrink(drawShime(0), 34); SP.oshiM = shrink(drawOshi(0), 50);
}
/* 大きいドット絵を縮めてマップ用に */
function shrink(c, h) {
  const w = Math.round(c.width * h / c.height), d = mkc(w, h), g = d.getContext('2d'), s = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, im = g.createImageData(w, h);
  const fx = c.width / w, fy = c.height / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cnt = {}; let best = 0, bk = -1, op = 0, tot = 0;
    for (let j = Math.floor(y * fy); j < Math.floor((y + 1) * fy); j++) for (let i = Math.floor(x * fx); i < Math.floor((x + 1) * fx); i++) { const k = (j * c.width + i) * 4; tot++; if (s[k + 3] < 128) continue; op++; const q = s[k] << 16 | s[k + 1] << 8 | s[k + 2]; const v = cnt[q] = (cnt[q] || 0) + (q === 0x2b2140 ? .7 : 1); if (v > best) { best = v; bk = q; } }
    if (op * 2 >= tot && bk >= 0) { const k = (y * w + x) * 4; im.data[k] = bk >> 16; im.data[k + 1] = bk >> 8 & 255; im.data[k + 2] = bk & 255; im.data[k + 3] = 255; }
  }
  g.putImageData(im, 0, 0); return d;
}
