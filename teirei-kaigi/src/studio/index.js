// ============================================================
// 会議タイルの映像。CG の素材(cg/)を読み込み、全員分を1枚のキャンバスに合成する。
//
//   studio.load()            素材を読み込む(進み具合は onLoad で受け取る)
//   studio.attach(el)        el にキャンバスを敷いて描き始める
//   studio.feeds = [...]     いま映す参加者
//
// キャンバスは画面が変わっても使い回す(WebGL の作り直しと素材の再送信を避けるため)。
// ============================================================
import manifest from "./cg/manifest.json";
import { poseOf } from "./pose.js";
import { createGlPainter } from "./painter-gl.js";
import { create2dPainter } from "./painter-2d.js";

const urls = import.meta.glob("./cg/*.webp", { eager: true, query: "?url", import: "default" });
const ALL = [...new Set([...Object.keys(manifest.cast), ...Object.keys(manifest.rooms), ...Object.keys(manifest.props)])];
// 最初の画面(参加前の確認)に映るのは自分だけなので、先にこれだけ読む
const FIRST = ["self", "dark"];

const FPS = 30;
const MAX_PIXELS = 2.6e6; // 高解像度の端末で描きすぎないための上限
const SECONDS_PER_STEP = 1.1; // progress は1秒ごとに届くので、その間をならす

const images = new Map();
const listeners = new Set();
let canvas, painter, host, observer, raf = 0, last = 0, frame = 0;
let feeds = [];
const lives = new Map(); // feed.id → その人の動きの状態
let parting = null; // 参加前の画面で自分が映っていた位置(ウィンドウの座標)と、そのときの動きの状態
let flight = null;  // そこから会議のタイルまで移動している途中
const FLIGHT_SECONDS = 0.5;

const reducedMotion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
const now = () => performance.now() / 1000;
const ready = (names) => names.every((n) => images.has(n));

async function fetchImage(name) {
  const image = new Image();
  image.src = urls[`./cg/${name}.webp`];
  await image.decode();
  images.set(name, image);
  painter?.warm(image);
  for (const notify of listeners) notify();
}

let loading;
function load() {
  // 1枚でも失敗したら、次に呼ばれたときに残りを読み直す
  loading ??= (async () => {
    const todo = (names) => Promise.all(names.filter((n) => !images.has(n)).map(fetchImage));
    await todo(FIRST);
    await todo(ALL);
  })().catch((error) => { loading = undefined; throw error; });
  return loading;
}

function createCanvas() {
  const make = () => {
    const el = document.createElement("canvas");
    el.className = "wall-canvas";
    el.setAttribute("aria-hidden", "true");
    return el;
  };
  canvas = make();
  painter = createGlPainter(canvas);
  if (!painter) {
    canvas = make(); // 一度 WebGL を求めたキャンバスは 2D に使えないので作り直す
    painter = create2dPainter(canvas);
  }
  for (const image of images.values()) painter.warm(image);
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => painter.setup());
}

function resize() {
  const { clientWidth: w, clientHeight: h } = host;
  const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / Math.max(1, w * h)));
  const [W, H] = [Math.round(w * scale), Math.round(h * scale)];
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  draw();
}

// 図の横幅 1280 のうち、タイルの縦横比に収まる中央だけを映す(縦長のタイルでは肩が切れる)
function viewFor(aspect) {
  const w = Math.min(1280, 720 * aspect);
  const h = w / aspect;
  return { x: 640 - w / 2, y: (720 - h) * 0.4, w, h };
}

function lifeOf(feed, t) {
  let s = lives.get(feed.id);
  if (!s) {
    s = { since: t, life: 0, at: t, from: feed.progress, to: feed.progress, stepAt: t, seed: 0, prop: null };
    for (const c of feed.id) s.seed = (s.seed * 31 + c.charCodeAt(0)) % 9973;
    s.life = (s.seed % 47) + 3;
    if (flight && feed.p.id === "self") ({ seed: s.seed, life: s.life } = flight.state);
    lives.set(feed.id, s);
  }
  if (!feed.silenced) s.life += Math.min(0.2, t - s.at);
  s.at = t;
  if (feed.progress !== s.to) {
    s.from = progressOf(s, t);
    s.to = feed.progress;
    s.stepAt = t;
  }
  return s;
}
const progressOf = (s, t) => s.from + (s.to - s.from) * Math.min(1, (t - s.stepAt) / SECONDS_PER_STEP);

function shotOf(feed, aspect, t, state) {
  const pose = poseOf({
    ...feed,
    progress: state ? progressOf(state, t) : feed.progress,
    t: state ? t - state.since : feed.t || 0,
    life: state ? state.life : feed.t || 0,
    seed: state ? state.seed : 1,
    calm: reducedMotion.matches || !state,
  });
  const names = [pose.room, pose.who];
  if (!ready(names)) return null;

  const shot = {
    pose, view: viewFor(aspect), frame: reducedMotion.matches ? 1 : frame,
    room: images.get(pose.room), room2: pose.roomMix > 0 ? images.get(`${pose.room}_night`) : null,
    prop: null, cast: null, lean: 0,
    fade: state ? Math.min(1, (t - state.since) / 0.35) : 1,
    dim: feed.dim ?? 1,
    glitch: feed.glitch || 0,
    noise: pose.room === "dark" ? 0.036 : 0.024,
  };
  if (pose.prop && images.has(pose.prop.name)) {
    const { layers } = manifest.props[pose.prop.name];
    let [a, b, mix] = pose.prop.mix;
    if (state && a === b) { // 立ち位置が変わるときだけ、短く重ねて切り替える
      if (state.prop?.to !== a) state.prop = { from: state.prop ? state.prop.to : a, to: a, at: t };
      mix = Math.min(1, (t - state.prop.at) / 0.25);
      a = state.prop.from;
    }
    shot.prop = { image: images.get(pose.prop.name), a: layers[a], b: layers[b], mix, weight: pose.prop.weight ?? 1 };
  }
  if (pose.body) {
    const person = manifest.cast[pose.who];
    const face = person[pose.face];
    shot.cast = {
      image: images.get(pose.who), face, body: person.layers[pose.body], head: person.layers[pose.head],
      patches: pose.patches.map(({ layer, weight }) => ({ rect: person.layers[layer], weight })),
    };
    // 顔が大きくなるぶん体ごと下げて、顔がタイルの真ん中に残るようにする
    const neck = face.collar - face.chin, center = face.collar - face.eye - 24;
    shot.lean = (neck * (1 + (pose.grow - 1) * 0.5) + pose.grow * (center - neck) - center) * 0.94;
  }
  return shot;
}

const between = (a, b, k) => Object.fromEntries(["x", "y", "w", "h"].map((n) => [n, a[n] + (b[n] - a[n]) * k]));

function draw() {
  if (!host || !canvas.width) return;
  const t = now();
  const scale = canvas.width / host.clientWidth;
  if (flight && t - flight.at > FLIGHT_SECONDS) flight = null;
  painter.begin();
  // 移動中の自分は、ほかのタイルの上を通るので最後に描く
  const order = flight ? [...feeds].sort((a, b) => (a.p.id === "self") - (b.p.id === "self")) : feeds;
  for (const feed of order) {
    const flying = flight && feed.p.id === "self";
    const at = flying ? between(flight, feed, 1 - (1 - (t - flight.at) / FLIGHT_SECONDS) ** 3) : feed;
    const box = {
      x: Math.round(at.x * scale), y: Math.round(at.y * scale),
      w: Math.round(at.w * scale), h: Math.round(at.h * scale), radius: (feed.radius ?? 8) * scale,
    };
    if (box.w < 2 || box.h < 2) continue;
    const shot = shotOf(feed, box.w / box.h, t, lifeOf(feed, t));
    if (!shot) continue;
    if (flying) shot.fade = 1;
    painter.tile(box, shot);
  }
  const live = new Set(feeds.map((f) => f.id));
  for (const id of lives.keys()) if (!live.has(id)) lives.delete(id);
}

function loop(ms) {
  raf = requestAnimationFrame(loop);
  if (ms - last < 1000 / FPS - 4) return;
  last = ms;
  frame += 1;
  draw();
}

export const studio = {
  load,
  isReady: () => ready(ALL),
  isFirstReady: () => ready(FIRST),
  progress: () => images.size / ALL.length,
  onLoad(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  attach(el) {
    if (!canvas) createCanvas();
    host = el;
    el.prepend(canvas);
    if (parting && !reducedMotion.matches && now() - parting.at < 0.25) {
      const r = el.getBoundingClientRect();
      flight = { ...parting, x: parting.x - r.left, y: parting.y - r.top, at: now() };
    }
    observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  },
  detach(el) {
    if (host !== el) return;
    cancelAnimationFrame(raf);
    observer.disconnect();
    const self = feeds.find((f) => f.takeoff);
    if (self && lives.has(self.id)) {
      const r = el.getBoundingClientRect();
      parting = { x: r.left + self.x, y: r.top + self.y, w: self.w, h: self.h, at: now(), state: lives.get(self.id) };
    }
    flight = null;
    canvas.remove();
    host = null;
    feeds = [];
    lives.clear();
  },
  set feeds(list) {
    feeds = list;
  },
  /** 動かない絵を target(2D キャンバス)に描く。feeds の位置と大きさは target の px。図鑑の見本に使う */
  still(target, list) {
    if (!canvas) createCanvas();
    const size = [canvas.width, canvas.height];
    canvas.width = target.width;
    canvas.height = target.height;
    painter.begin();
    for (const feed of list) {
      const shot = shotOf(feed, feed.w / feed.h, 0, null);
      if (shot) painter.tile({ ...feed, radius: feed.radius || 0 }, shot);
    }
    target.getContext("2d").drawImage(canvas, 0, 0);
    [canvas.width, canvas.height] = size;
  },
};
