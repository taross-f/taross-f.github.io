import { DAYS } from "../anomalies";
import { CheckIcon } from "./icons";

/**
 * 月〜金の進み具合。
 * done … 終わった日数 / current … いまの曜日(0〜4) / fresh … たった今終わった曜日 / undone … 失敗で消えた日数
 */
export function WeekStrip({ done = 0, current = null, fresh = null, undone = 0 }) {
  return (
    <ol className="week" aria-label="今週の進み具合">
      {DAYS.map((day, i) => {
        const state = i < done ? "done" : i === current ? "current" : "todo";
        const note = { done: "、終了", current: "、今日", todo: "" }[state];
        return (
          <li key={day} className={`week-day is-${state}${i === fresh ? " is-fresh" : ""}${i < undone ? " is-undone" : ""}`}
            style={{ "--from-end": undone - 1 - i }} aria-label={`${day}曜日${note}`}>
            {day}
            {(state === "done" || i < undone) && <span className="week-check"><CheckIcon size={12} /></span>}
          </li>
        );
      })}
    </ol>
  );
}
