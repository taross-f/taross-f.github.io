import { useEffect, useRef } from "react";
import { track } from "../analytics";
import { XIcon } from "./icons";

// Xシェアボタン。ブログ本文(_includes/share_bar.html)と同じ公式ウィジェット方式:
// twitter.com/share へのアンカーを widgets.js(index.htmlで読み込み)が公式ボタンに変換する。
// 素のintentリンクやnavigator.shareで自前実装するとXアプリのWebView横取りバグを踏むため、
// 実機で動作実績のあるこの方式に揃えている。
// widgets.jsが読み込めない環境では、同じパラメータを持つ素のリンクとしてそのまま動く。
const SHARE_URL = "https://blog.taross-f.dev/apps/teirei-kaigi/";
const SHARE_HASHTAG = "定例会議";

// 公式ウィジェットはiframeになるためonClickでは計測できない。
// widgets.jsのtweetイベントに一度だけバインドし、data-share-fromで画面を特定する。
let tweetTrackingBound = false;
function bindTweetTracking(t) {
  if (tweetTrackingBound || !t || !t.events) return;
  tweetTrackingBound = true;
  t.events.bind("tweet", (e) => {
    const wrap = e && e.target && e.target.closest ? e.target.closest("[data-share-from]") : null;
    track("share_click", { from: (wrap && wrap.getAttribute("data-share-from")) || "unknown", method: "widget" });
  });
}

export function ShareButton({ text, from }) {
  const overlayRef = useRef(null);
  // widgets.js はアンカーのクエリパラメータからも設定を読むので、
  // フォールバック(未変換のリンク)でも同じ内容でポスト画面が開く。
  const href = "https://twitter.com/share?ref_src=twsrc%5Etfw"
    + "&text=" + encodeURIComponent(text)
    + "&url=" + encodeURIComponent(SHARE_URL)
    + "&hashtags=" + encodeURIComponent(SHARE_HASHTAG);
  useEffect(() => {
    const t = window.twttr;
    if (!t || typeof t.ready !== "function") return;
    t.ready((tw) => {
      bindTweetTracking(tw);
      const overlay = overlayRef.current;
      if (!overlay) return;
      // 公式ボタン(iframe)は見た目を変えられないため、透明にしてボタン全面に
      // 引き伸ばして重ねる。見えるのは自前デザイン、クリックが届くのは公式ボタン。
      const fit = () => {
        const iframe = overlay.querySelector("iframe");
        if (!iframe) return;
        const or = overlay.getBoundingClientRect();
        const w = iframe.offsetWidth || 1;
        const h = iframe.offsetHeight || 1;
        iframe.style.transform = `scale(${or.width / w}, ${or.height / h})`;
        iframe.style.transformOrigin = "center";
      };
      // Reactが後からマウントしたアンカーを公式ボタンに変換させる。
      // widgets.load は変換完了で解決するPromiseを返す(古い実装向けにタイマーでも保険)。
      const p = tw.widgets.load(overlay);
      if (p && typeof p.then === "function") p.then(fit);
      setTimeout(fit, 1500);
    });
  }, []);
  return (
    <div className="button button-plain share">
      <XIcon size={14} /> Xでシェア
      <div ref={overlayRef} data-share-from={from} className="share-overlay">
        <a href={href} className="twitter-share-button" target="_blank" rel="noopener noreferrer"
          data-text={text} data-url={SHARE_URL} data-hashtags={SHARE_HASHTAG} data-lang="ja" data-size="large"
          onClick={() => track("share_click", { from, method: "plain_link" })}
          aria-label="Xでシェアする">
          ポストする
        </a>
      </div>
    </div>
  );
}
