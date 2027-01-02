import { WeekStrip } from "../ui/WeekStrip";

/** 正解して次の日へ進む間の画面。何が異変だったかは教えない(図鑑でだけ分かる) */
export function Interlude({ result, dayIdx }) {
  const endless = result.streak != null;
  return (
    <div className="notice" role="status">
      <p className="notice-title">{result.title}</p>
      {endless ? (
        <p className="score"><span>連続正解</span><b>{result.streak}</b></p>
      ) : (
        <>
          <WeekStrip done={dayIdx + 1} current={dayIdx + 1} fresh={dayIdx} />
          <p className="notice-sub">{result.sub}</p>
        </>
      )}
    </div>
  );
}
