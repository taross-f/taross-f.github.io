import { useLayoutEffect, useRef, useState } from "react";
import { studio } from "../studio";

const GAP = 10;
// タイルの縦横比の範囲。縦長の画面では 3:4 まで細くなり、肩が切れて写る。
const MIN_ASPECT = 0.75;
const MAX_ASPECT = 16 / 9;

/**
 * ギャラリービューの並べ方。Zoom 同様、縦横比を保ったままいちばん大きく並べられる列数を選ぶ。
 * CSS grid の 1fr 行で埋めると、横長の画面でタイルが縦に伸びて顔が極端に拡大されるので、実寸で決める。
 */
export function galleryLayout(W, H, n, gap = GAP) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cw = (W - gap * (cols - 1)) / cols;
    const ch = (H - gap * (rows - 1)) / rows;
    if (cw <= 0 || ch <= 0) continue;
    const aspect = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, cw / ch));
    const w = Math.min(cw, ch * aspect);
    if (!best || w * (w / aspect) > best.w * best.h) best = { w, h: w / aspect, cols, rows };
  }
  if (!best) return [];
  const w = Math.floor(best.w), h = Math.floor(best.h);
  const top = (H - best.rows * h - (best.rows - 1) * gap) / 2;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / best.cols);
    const inRow = row === best.rows - 1 ? n - row * best.cols : best.cols;
    const left = (W - inRow * w - (inRow - 1) * gap) / 2;
    return { x: Math.round(left + (i % best.cols) * (w + gap)), y: Math.round(top + row * (h + gap)), w, h };
  });
}

/**
 * 参加者の映像を並べる。映像は studio が1枚のキャンバスに描き、名前などは上に DOM で重ねる。
 * feeds  … 映像ごとの { id, p, progress, talking, silenced, ... }(studio/pose.js を参照)
 * layout … (幅, 高さ, 数) => [{ x, y, w, h }]
 * children(feed, rect) … タイルに重ねる要素
 */
export function VideoWall({ feeds, layout = galleryLayout, radius = 8, className = "", children }) {
  const ref = useRef(null);
  const [box, setBox] = useState(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    studio.attach(el);
    return () => {
      observer.disconnect();
      studio.detach(el);
    };
  }, []);

  const rects = box && box.w > 0 && box.h > 0 ? layout(box.w, box.h, feeds.length) : [];
  useLayoutEffect(() => {
    studio.feeds = feeds.map((feed, i) => ({ radius, ...feed, ...rects[i] })).filter((f) => f.w && !f.p.cameraOff);
  });

  return (
    <div ref={ref} className={`wall ${className}`}>
      {children && feeds.map((feed, i) => rects[i] && (
        <div key={feed.id} className="wall-slot" style={{ left: rects[i].x, top: rects[i].y, width: rects[i].w, height: rects[i].h }}>
          {children(feed, rects[i])}
        </div>
      ))}
    </div>
  );
}
