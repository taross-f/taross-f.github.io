import { MicIcon } from "./icons";

/** タイル左下の名札。speaking のあいだはマイクの代わりに音量の棒が動く */
export function NameTag({ name, muted, speaking = false }) {
  return (
    <div className={`name-tag ${muted ? "is-muted" : "is-live"}`}>
      {speaking ? <span className="level" aria-hidden="true"><i /><i /><i /></span> : <MicIcon muted={muted} size={14} />}
      <span className="name-tag-name">{name}</span>
    </div>
  );
}
