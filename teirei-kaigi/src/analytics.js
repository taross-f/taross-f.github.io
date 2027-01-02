// Google Analytics(gtag)イベント送信。index.html で gtag を読み込み済み。
// 開発時(vite)やトラッキング拒否環境では gtag が無いので黙って無視する。
export function track(name, params) {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", name, params || {});
  }
}
