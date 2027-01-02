import { SoundIcon } from "./icons";

export function SoundToggle({ on, onToggle }) {
  return (
    <button type="button" className="icon-button" onClick={onToggle} aria-pressed={on}
      aria-label={on ? "サウンドをオフにする" : "サウンドをオンにする"}>
      <SoundIcon on={on} size={20} />
    </button>
  );
}
