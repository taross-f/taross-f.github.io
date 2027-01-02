import { useEffect, useState } from "react";
import { studio } from "../studio";

/** 映像の素材がそろうまでの待ち画面 */
export function Connecting({ failed, onRetry, onBack }) {
  const [progress, setProgress] = useState(studio.progress);
  useEffect(() => studio.onLoad(() => setProgress(studio.progress())), []);

  return (
    <div className="notice notice-dark" role="status">
      {failed ? (
        <>
          <p className="notice-title">会議に接続できませんでした</p>
          <p className="notice-sub">参加者の映像を読み込めていません。<wbr />通信状態を確かめて、もう一度接続してください。</p>
          <div className="notice-actions">
            <button type="button" className="button button-join" onClick={onRetry}>もう一度接続</button>
            <button type="button" className="button button-plain" onClick={onBack}>タイトルへ</button>
          </div>
        </>
      ) : (
        <>
          <p className="notice-title">会議に接続しています…</p>
          <div className="connect-bar"><i style={{ transform: `scaleX(${progress})` }} /></div>
        </>
      )}
    </div>
  );
}
