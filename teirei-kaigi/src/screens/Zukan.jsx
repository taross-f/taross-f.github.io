import { ANOMALIES } from "../anomalies";
import { Seal } from "../ui/Seal";
import { BackIcon, PersonIcon } from "../ui/icons";
import { Evidence } from "./Evidence";

/** 異変図鑑。会議のギャラリー表示と同じ形で、見破った異変だけカメラが入る */
export function Zukan({ discovered, onBack }) {
  const found = new Set(discovered);
  const complete = found.size >= ANOMALIES.length;
  return (
    <div className="zukan">
      <header className="meeting-bar zukan-bar">
        <button type="button" className="icon-button" onClick={onBack} aria-label="タイトルへ戻る"><BackIcon size={22} /></button>
        <h1>異変図鑑</h1>
        <span className="zukan-count"><b>{found.size}</b> / {ANOMALIES.length}</span>
      </header>
      <div className="zukan-scroll">
        {complete && (
          <div className="zukan-complete">
            <Seal />
            <p>すべての異変を見破りました。<wbr />お見事です。</p>
          </div>
        )}
        <ol className="zukan-grid">
          {ANOMALIES.map((a) => (
            <li key={a.id} className={found.has(a.id) ? "specimen" : "specimen is-unknown"}>
              <div className="specimen-view">{found.has(a.id) ? <Evidence id={a.id} /> : <PersonIcon />}</div>
              <p>{found.has(a.id) ? a.label : "？？？（未発見）"}</p>
            </li>
          ))}
        </ol>
        <p className="zukan-note">異変を正しく見破る（退出する）と図鑑に記録されます。</p>
      </div>
    </div>
  );
}
