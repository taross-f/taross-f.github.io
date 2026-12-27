/* ============================================================
   audio : 矩形波2・三角波1・ノイズ1 のチップチューン
   曲はコード進行＋メロディで書き、伴奏は型から組み立てる
   ============================================================ */
const Snd = { ctx: null, on: true, song: null, name: '' };
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
const hz = m => 440 * 2 ** ((m - 69) / 12);
function audioOn() {
  if (TEST) return; if (Snd.ctx) { if (Snd.ctx.state !== 'running') Snd.ctx.resume?.().catch(() => { }); return; }
  try {
    const C = Snd.ctx = new (window.AudioContext || window.webkitAudioContext)(); C.resume?.().catch(() => { });
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(C.destination);
    Snd.master = C.createGain(); Snd.master.gain.value = Snd.on ? .9 : 0; Snd.master.connect(comp);
    Snd.mus = C.createGain(); Snd.mus.gain.value = .52; Snd.mus.connect(Snd.master); Snd.fx = C.createGain(); Snd.fx.gain.value = 1.5; Snd.fx.connect(Snd.master);
    const dl = C.createDelay(1), fb = C.createGain(), lp = C.createBiquadFilter(), wet = C.createGain(); dl.delayTime.value = .27; fb.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 2400; wet.gain.value = .3; Snd.echo = dl; dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(Snd.mus);
    const pw = d => { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) { re[i] = 2 / (i * Math.PI) * Math.sin(2 * Math.PI * i * d); im[i] = 2 / (i * Math.PI) * (1 - Math.cos(2 * Math.PI * i * d)); } return C.createPeriodicWave(re, im); };
    Snd.w = { p12: pw(.125), p25: pw(.25), p50: pw(.5) };
    const nb = C.createBuffer(1, C.sampleRate, C.sampleRate), d = nb.getChannelData(0); let r = 1; for (let i = 0; i < d.length; i++) { r = (r * 16807) % 2147483647; d[i] = r / 1073741823.5 - 1; } Snd.nb = nb;
    if (Snd.want) { const n = Snd.want; Snd.want = null; play(n); }
  } catch (e) { Snd.ctx = null; }
}
function tone(o) { /* {f,t,d,w,v,to,at,out,echo,a} */
  const C = Snd.ctx; if (!C) return; const t = o.t ?? C.currentTime, d = o.d ?? .1, q = C.createOscillator(), g = C.createGain();
  if (Snd.w[o.w]) q.setPeriodicWave(Snd.w[o.w]); else q.type = o.w || 'triangle';
  q.frequency.setValueAtTime(o.f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.at ?? d));
  const v = o.v ?? .15, a = o.a ?? .004; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(v * (o.s ?? .55), t + a, o.k ?? .09); g.gain.setTargetAtTime(0, t + d, .018);
  q.connect(g); g.connect(o.out || Snd.fx); if (o.echo) g.connect(Snd.echo); q.start(t); q.stop(t + d + .14);
}
function hiss(o) { const C = Snd.ctx; if (!C) return; const t = o.t ?? C.currentTime, d = o.d ?? .1, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = Snd.nb; s.loop = true; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f ?? 3000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(o.v ?? .2, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f); f.connect(g); g.connect(o.out || Snd.fx); s.start(t, (t * 7.3) % .8); s.stop(t + d + .02); }

/* ---- 曲 ---- */
const CH = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], dim: [0, 3, 6], sus: [0, 5, 7] };
function chord(s) { const m = /^([A-G][#b]?)(m7|M7|dim|sus|m|7)?(?:\/([A-G][#b]?))?$/.exec(s), r = midi(m[1] + '3') % 12; return { r, n: CH[m[2] || ''].map(i => r + i), b: m[3] ? midi(m[3] + '3') % 12 : r }; }
const SONGS = {
  title: { bpm: 96, beat: 3, lead: 'p25', ch: 'C G/B Am Em F C/E Dm7 G | C G/B Am C/G F Fm C/G C', arp: 'waltz', bass: 'one', m: 'G4 E5 D5|D5_.5 C5_.5 B4_2|A4 C5 E5|G4_2 B4|A4 F5 E5|E5_.5 D5_.5 C5_2|D5 A4 C5|B4_2 G4|G4 E5 D5|D5_.5 E5_.5 G5_2|A5 G5 E5|E5_.5 D5_.5 C5 E5|F5 E5 D5|C5 Ab4 C5|E5_1.5 D5_.5 B4|C5_3' },
  village: { bpm: 118, beat: 4, lead: 'p25', ch: 'F Bb F C F Bb C7 F | Dm Am Bb F Gm Am Bb C', arp: 'off', bass: 'oom', dr: 'soft', m: 'C5_.5 F5_.5 A5 G5_.5 F5_.5 C5|D5_.5 F5_.5 Bb5 A5_.5 G5_.5 F5|A5 F5_.5 A5_.5 G5_.5 F5_.5 D5|C5_.5 D5_.5 E5_.5 G5_.5 C5_2|C5_.5 F5_.5 A5 G5_.5 A5_.5 C6|Bb5_.5 A5_.5 G5_.5 F5_.5 D5 F5|E5_.5 G5_.5 Bb5_.5 A5_.5 G5 E5|F5_3 r|D5_1.5 E5_.5 F5 A5|E5_1.5 F5_.5 E5 C5|D5_.5 F5_.5 Bb5 A5_.5 G5_.5 F5|A5 G5_.5 F5_.5 C5_2|Bb4_.5 D5_.5 G5 F5_.5 E5_.5 D5|C5_.5 E5_.5 A5 G5_.5 F5_.5 E5|D5_.5 E5_.5 F5_.5 G5_.5 A5_.5 Bb5_.5 C6|Bb5 G5 E5 C5' },
  field: { bpm: 108, beat: 4, lead: 'p12', ch: 'Em D C D Em G Am B7 | C D Bm Em Am D B7 Em', arp: 'eight', bass: 'oom', dr: 'march', m: 'E5_1.5 F#5_.5 G5 B4|A5_1.5 G5_.5 F#5_2|G5 E5_.5 F#5_.5 G5 C6|B5_.5 A5_.5 F#5_3|E5_1.5 F#5_.5 G5 B5|D6 B5 G5_2|A5_.5 B5_.5 C6 B5_.5 A5_.5 E5|F#5_3 r|E5_.5 G5_.5 C6_1.5 B5_.5 A5_.5 G5_.5|F#5_.5 A5_.5 D6_1.5 C6_.5 B5_.5 A5_.5|B5 F#5 D5 F#5|G5_3 E5|A5_.5 B5_.5 C6 E6 C6|D6_.5 C6_.5 B5_.5 A5_.5 F#5_2|G5_.5 F#5_.5 D#5 F#5 B5|E5_3 r' },
  battle: { bpm: 166, beat: 4, lead: 'p25', ch: 'Am Am F G Am Am F E7 | C G Am Em F C Dm E7', arp: 'chop', bass: 'drive', dr: 'rock', m: 'A4_.5 C5_.5 E5_.5 A5 G5_.5 E5_.5 C5_.5|D5_.5 E5_.5 C5_.5 A4_1.5 r|F5 E5_.5 D5_.5 C5 A4|B4_.5 C5_.5 D5_.5 G5_1.5 F5_.5 D5_.5|E5_.5 A5_.5 C6_.5 B5 A5_.5 G5_.5 E5_.5|A5_.5 G5_.5 E5_.5 D5_.5 C5 A4|F5_.5 A5_.5 C6 B5_.5 A5_.5 F5|E5 G#5 B5 E5|G5_1.5 E5_.5 C6_1.5 B5_.5|B5_.5 A5_.5 G5_.5 D5_1.5 G5|A5_1.5 E5_.5 C5 E5|G5 F5_.5 E5_.5 B4_2|A5_.5 F5_.5 C5_.5 F5_.5 A5 C6|G5_.5 E5_.5 C5_.5 E5_.5 G5_2|F5_.5 A5_.5 D6 C6_.5 B5_.5 A5|G#5_.5 B5_.5 E6 D6_.5 B5_.5 G#5' },
  boss: { bpm: 150, beat: 4, lead: 'p50', ch: 'Dm Dm Bb A Dm Gm Bb A7 | Gm Dm Eb A Bb C A7 A7', arp: 'six', bass: 'gallop', dr: 'heavy', m: 'A4 F5_2 E5|E5_.5 D5_.5 C#5_3|D5 F5 Bb5_2|A5_2 G5 E5|A4 F5_2 E5|E5_.5 F5_.5 G5_3|A5 Bb5 D6_2|C#6_2 A5_2|Bb5_1.5 A5_.5 G5 D5|A5_1.5 G5_.5 F5 D5|G5_1.5 F5_.5 Eb5 Bb4|E5_2 C#5_2|D5 F5 Bb5 D6|E5 G5 C6 E6|C#6 E6 G6 E6|A5 C#6 E6_2' },
  hall: { bpm: 66, beat: 3, lead: 'p12', ch: 'Dm A/C# Dm/C Bdim Bb Dm/A Gm A', arp: 'one', bass: 'one', m: 'A4 F5 E5|E5_.5 D5_.5 C#5_2|D5 A4 F4|G4_.5 F4_.5 D4_2|Bb4 D5 C5|A4_.5 G4_.5 F4_2|G4 Bb4 D5|C#5_3' },
  end: { bpm: 90, beat: 3, tr: 2, lead: 'p25', ch: 'C G/B Am Em F C/E Dm7 G | C G/B Am C/G F Fm C/G C', arp: 'waltz6', bass: 'one', dr: 'brush', m: 'G4 E5 D5|D5_.5 C5_.5 B4_2|A4 C5 E5|G4_2 B4|A4 F5 E5|E5_.5 D5_.5 C5_2|D5 A4 C5|B4_2 G4|G4 E5 D5|D5_.5 E5_.5 G5_2|A5 G5 E5|E5_.5 D5_.5 C5 E5|F5 E5 D5|C5 Ab4 C5|E5_1.5 D5_.5 B4|C5_3' },
  win: { bpm: 138, beat: 4, once: 1, lead: 'p25', ch: 'C G C', arp: 'chop', bass: 'oom', m: 'E5_.25 G5_.25 C6 B5_.5 C6_.5 G5_.5 E5|D5_.5 G5_.25 A5_.25 B5_.5 D6_.5 C6_.5 B5_.5 D6|E6_.5 C6_3 r_.5' },
};
SONGS.shime = { ...SONGS.battle, bpm: 178, tick: 1 };
function compile(id) {
  const s = SONGS[id], ev = [], tr = s.tr || 0, B = s.beat, bars = s.m.split('|'), cs = s.ch.replace('|', ' ').trim().split(/\s+/); let t = 0;
  bars.forEach((b, i) => { let u = 0; for (const k of b.trim().split(/\s+/)) { const [n, l = '1'] = k.split('_'), L = +l; if (n !== 'r') ev.push({ t: t + u, d: L * .92, m: midi(n) + tr, c: 'L' }); u += L; } if (Math.abs(u - B) > .001) (compile.err ||= []).push(`${id} bar${i + 1}=${u}`); t += B; });
  if (bars.length !== cs.length) (compile.err ||= []).push(`${id} chords ${cs.length} bars ${bars.length}`);
  cs.forEach((c, i) => {
    const q = chord(c), T = i * B, lo = 36 + tr + q.b + (q.b > 7 ? -12 : 0), up = k => 60 + tr + (q.n[k % q.n.length]) - (q.r > 6 ? 12 : 0) + 12 * Math.floor(k / q.n.length), b = (x, d, m) => ev.push({ t: T + x, d, m, c: 'B' }), a = (x, d, k, v = 1) => ev.push({ t: T + x, d, m: up(k), c: 'H', v });
    const five = lo + 7;
    ({ one: () => { b(0, B * .9, lo); }, oom: () => { for (let x = 0; x < B; x += 2) { b(x, .8, lo); b(x + 1, .8, x % 4 ? five : lo + 12); } }, drive: () => { [0, 0, 12, 0, 7, 0, 12, 7].forEach((o, j) => b(j * .5, .42, lo + o)); }, gallop: () => { for (let x = 0; x < 4; x++) { b(x, .42, lo); b(x + .5, .2, lo + (x & 1 ? 12 : 0)); b(x + .75, .2, lo); } } })[s.bass]();
    ({ waltz: () => { a(1, .7, 1); a(1, .7, 2); a(2, .7, 1); a(2, .7, 2); }, waltz6: () => { [0, 1, 2, 3, 2, 1].forEach((k, j) => a(j * .5, .46, k, .9)); }, off: () => { for (let x = 0; x < 4; x++) { a(x + .5, .28, 1); a(x + .5, .28, 2); } }, eight: () => { [0, 2, 1, 2, 3, 2, 1, 2].forEach((k, j) => a(j * .5, .4, k, .8)); }, chop: () => { for (const x of [0, .5, 1.5, 2, 2.5, 3.5]) { a(x, .2, 1, .8); a(x, .2, 2, .8); } }, six: () => { [0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1].forEach((k, j) => a(j * .25, .2, k, .62)); }, one: () => { a(0, B * .9, 0, .7); a(0, B * .9, 2, .7); } })[s.arp]();
    const dr = (x, k) => ev.push({ t: T + x, c: 'D', k });
    ({ soft: () => { dr(0, 'k'); dr(2, 'k'); dr(1, 'h'); dr(3, 'h'); dr(1.5, 'h'); dr(3.5, 'h'); }, march: () => { dr(0, 'k'); dr(1, 'r'); dr(2, 'k'); dr(3, 'r'); dr(3.5, 'r'); }, rock: () => { dr(0, 'k'); dr(1.5, 'k'); dr(2, 'k'); dr(1, 's'); dr(3, 's'); for (let x = 0; x < 4; x += .5) dr(x, 'h'); if (i % 8 === 7) { dr(3.25, 's'); dr(3.5, 's'); dr(3.75, 's'); } }, heavy: () => { dr(0, 'k'); dr(.75, 'k'); dr(2, 'k'); dr(2.75, 'k'); dr(1, 's'); dr(3, 's'); for (let x = 0; x < 4; x += .5) dr(x, 'h'); if (i % 4 === 3) { dr(3.5, 's'); dr(3.75, 's'); } }, brush: () => { dr(1, 'h'); dr(2, 'h'); } })[s.dr]?.();
    if (s.tick) for (let x = 0; x < 4; x++) ev.push({ t: T + x, c: 'T', k: x & 1 });
  });
  ev.sort((x, y) => x.t - y.t); return { ...s, id, ev, len: t };
}
const compiled = {};
function play(id) {
  if (TEST || Snd.name === id) return; Snd.name = id; Snd.want = id; if (!Snd.ctx) return; stopSong(.25); if (!id) return;
  const s = compiled[id] ||= compile(id), bus = Snd.ctx.createGain(); bus.gain.value = 1; bus.connect(Snd.mus);
  Snd.song = { s, bus, i: 0, base: Snd.ctx.currentTime + .08, loop: 0 };
}
function stopSong(fade = .5) { const q = Snd.song; Snd.song = null; if (q) { const t = Snd.ctx.currentTime; q.bus.gain.setTargetAtTime(0, t, fade / 3); setTimeout(() => q.bus.disconnect(), fade * 1000 + 600); } }
function hush(fade = .5) { Snd.name = ''; Snd.want = null; if (Snd.ctx) stopSong(fade); }
function songTick() {
  const q = Snd.song, C = Snd.ctx; if (!q || !C || C.state !== 'running') return; const s = q.s, sp = 60 / s.bpm, now = C.currentTime;
  if (now - q.base - (q.i ? s.ev[Math.min(q.i, s.ev.length - 1)].t * sp : 0) > 1) { q.base = now + .05 - (s.ev[q.i]?.t || 0) * sp; }
  for (; ;) {
    if (q.i >= s.ev.length) { if (s.once) { if (now > q.base + s.len * sp + .3) Snd.song = null; return; } if (q.base + s.len * sp > now + .3) return; q.base += s.len * sp; q.i = 0; }
    const e = s.ev[q.i], t = q.base + e.t * sp; if (t > now + .3) return; q.i++;
    if (t < now - .05) continue; const d = e.d * sp, o = { t, d, out: q.bus };
    if (e.c === 'L') tone({ ...o, f: hz(e.m), w: s.lead, v: .135, s: .6, k: .16, echo: 1 });
    else if (e.c === 'H') tone({ ...o, f: hz(e.m), w: 'p12', v: .042 * (e.v || 1), s: .4 });
    else if (e.c === 'B') tone({ ...o, f: hz(e.m), w: 'triangle', v: .27, s: .8 });
    else if (e.c === 'T') tone({ t, d: .03, f: e.k ? 1050 : 1500, w: 'p50', v: .06, out: q.bus });
    else if (e.k === 'k') tone({ t, d: .1, f: 150, to: 42, w: 'triangle', v: .5, s: .3, out: q.bus });
    else hiss({ t, d: { s: .13, h: .035, r: .07 }[e.k], f: { s: 1900, h: 7500, r: 2600 }[e.k], type: 'highpass', v: { s: .15, h: .045, r: .07 }[e.k], out: q.bus });
  }
}
setInterval(songTick, 60);

/* ---- 効果音 ---- */
const seq = (ns, st, o) => { const C = Snd.ctx; if (C) ns.forEach((n, i) => tone({ f: hz(midi(n)), t: C.currentTime + i * st, d: st * .9, w: 'p25', v: .13, ...o })); };
const VOICE = [[/^ポチ「/, 1180], [/^オシマイ「/, 150], [/^むらおさ「/, 300], [/^ハナ「/, 900], [/^おばあさん「/, 480], [/^ぶきや「/, 260], [/^もんばん「/, 220]];
const Sfx = new Proxy({
  blip(v) { let f = 560; for (const [r, q] of VOICE) if (r.test(v)) f = q; tone({ f: f * (1 + (Math.random() - .5) * .09), d: .026, w: 'p50', v: .075 }); },
  next() { tone({ f: 640, to: 300, d: .055, w: 'p50', v: .2 }); const C = Snd.ctx; tone({ f: 980, d: .03, t: C.currentTime + .05, w: 'p25', v: .07 }); },
  ok() { seq(['E5', 'A5'], .05); }, no() { tone({ f: 160, to: 110, d: .14, w: 'p50', v: .13 }); },
  pick() { tone({ f: 420, to: 880, d: .07, w: 'triangle', v: .3 }); },
  swap() { const t = Snd.ctx.currentTime; hiss({ d: .15, f: 900, to: 6000, type: 'bandpass', v: .9 }); tone({ f: 700, to: 1400, d: .09, w: 'p25', v: .09 }); tone({ t: t + .22, f: 1760, d: .05, w: 'p50', v: .1 }); tone({ t: t + .22, f: 220, d: .05, w: 'triangle', v: .3 }); },
  pochi() { tone({ f: 1050, to: 1500, d: .07, w: 'p25', v: .13 }); },
  maru() { const t = Snd.ctx.currentTime; for (let i = 0; i < 5; i++) hiss({ t: t + i * .11, d: .1, f: 2600 + i * 300, type: 'bandpass', v: .8 }); ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone({ t: t + .52 + i * .06, f: hz(midi(n)), d: .1, w: 'p25', v: .1 })); },
  niju() { const t = Snd.ctx.currentTime; for (let i = 0; i < 3; i++) hiss({ t: t + i * .1, d: .09, f: 2400 + i * 300, type: 'bandpass', v: .7 }); ['G5', 'C6'].forEach((n, i) => tone({ t: t + .32 + i * .07, f: hz(midi(n)), d: .1, w: 'p25', v: .09 })); },
  hit() { hiss({ d: .18, f: 3600, to: 300, v: 1.1 }); tone({ f: 210, to: 60, d: .14, w: 'p50', v: .34 }); },
  hurt() { hiss({ d: .22, f: 2200, to: 200, v: 1.1 }); tone({ f: 330, to: 80, d: .2, w: 'p25', v: .32 }); },
  boom() { const t = Snd.ctx.currentTime; hiss({ d: .9, f: 5000, to: 90, v: .62 }); tone({ f: 130, to: 28, d: .8, w: 'triangle', v: .55, s: .8, k: .4 }); for (let i = 0; i < 6; i++) tone({ t: t + i * .045, f: 900 - i * 120, to: 120, d: .1, w: 'p50', v: .13 }); },
  miss() { hiss({ d: .2, f: 1200, to: 5000, type: 'bandpass', v: 1.3 }); }, slash() { hiss({ d: .13, f: 6000, to: 1200, type: 'bandpass', v: 1.3 }); },
  heal() { seq(['G5', 'C6', 'E6', 'G6'], .07, { w: 'triangle', v: .25 }); }, coin() { seq(['B5', 'E6'], .07, { w: 'p50', v: .1 }); }, exp() { seq(['C6', 'D6', 'E6', 'G6', 'A6'], .045, { w: 'p12', v: .12 }); },
  psn() { for (let i = 0; i < 5; i++) tone({ t: Snd.ctx.currentTime + i * .07, f: 300 - i * 30 + (i & 1) * 90, d: .06, w: 'p12', v: .13 }); }, inkup() { seq(['A4', 'D5', 'A5'], .06, { w: 'triangle', v: .3 }); },
  level() { seq(['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6', 'G6'], .075, { v: .14 }); }, enc() { const t = Snd.ctx.currentTime; for (let i = 0; i < 9; i++) tone({ t: t + i * .05, f: 220 * 2 ** ((i * 5 % 12) / 12 + i / 9), d: .05, w: 'p50', v: .12 }); },
  step() { hiss({ d: .04, f: 1100, v: .5 }); }, door() { hiss({ d: .3, f: 500, to: 120, v: .5 }); tone({ f: 90, to: 50, d: .3, w: 'triangle', v: .4 }); },
  rumble(d = 1.4) { hiss({ d, f: 240, to: 110, v: .9 }); tone({ f: 52, to: 44, d, w: 'p50', v: .13, s: .9 }); }, slam() { hiss({ d: .5, f: 1200, to: 60, v: 1 }); tone({ f: 90, to: 30, d: .4, w: 'triangle', v: .8 }); },
  page() { hiss({ d: .12, f: 2500, to: 5200, type: 'bandpass', v: 1.4 }); }, erase() { tone({ f: 880, to: 55, d: 1.3, at: 1.2, w: 'p50', v: .15, s: .9, k: .5 }); },
  flip() { const t = Snd.ctx.currentTime; tone({ f: 120, to: 360, d: .12, w: 'p50', v: .2 }); hiss({ t, d: .15, f: 700, to: 3000, type: 'bandpass', v: .4 }); }, die() { seq(['E5', 'D#5', 'D5', 'C#5', 'C5', 'G4'], .12, { w: 'p50', v: .12 }); },
  meow() { tone({ f: 620, to: 980, at: .12, d: .32, w: 'p25', v: .13, s: .7 }); }, poof() { hiss({ d: .32, f: 1600, to: 400, type: 'bandpass', v: 1.5 }); }, tick() { tone({ f: 1500, d: .035, w: 'p50', v: .2 }); }, blink() { tone({ f: 740, d: .06, w: 'triangle', v: .22 }); }, bell() { seq(['E6', 'B6'], .14, { w: 'triangle', v: .25, d: .5 }); },
}, { get: (o, k) => (...a) => { if (Snd.ctx && Snd.ctx.state === 'running') try { o[k]?.(...a); } catch { } } });
function setSound(on) { Snd.on = on; if (Snd.master) Snd.master.gain.setTargetAtTime(on ? .9 : 0, Snd.ctx.currentTime, .02); try { localStorage.setItem('mada-snd', on ? '1' : '0'); } catch { } }
