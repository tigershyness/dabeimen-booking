"use client";

import { WEEKDAYS, monthWeeks, shiftMonth } from "@/lib/schedule";

export type DayInfo = { state: "open" | "full" | "none"; hint?: string };

/** 月曆：星期一開始；可選的日子由 info 決定 */
export function MonthCalendar({
  month, onMonth, minMonth, maxMonth, selected, onSelect, info, today,
}: {
  month: string; onMonth: (m: string) => void; minMonth: string; maxMonth: string;
  selected: string | null; onSelect: (d: string) => void; info: (d: string) => DayInfo; today: string;
}) {
  const [y, m] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="icon-btn" onClick={() => onMonth(shiftMonth(month, -1))} disabled={month <= minMonth} aria-label="上個月">‹</button>
        <h2><span className="num">{y}</span> 年 <span className="num">{m}</span> 月</h2>
        <button type="button" className="icon-btn" onClick={() => onMonth(shiftMonth(month, 1))} disabled={month >= maxMonth} aria-label="下個月">›</button>
      </div>
      <table className="cal-grid">
        <thead>
          <tr>{WEEKDAYS.map((w, i) => <th key={w} scope="col" className={i >= 5 ? "we" : undefined}>{w}</th>)}</tr>
        </thead>
        <tbody>
          {monthWeeks(month).map((week, wi) => (
            <tr key={wi}>
              {week.map((d, i) => {
                if (!d) return <td key={i} />;
                const { state, hint } = info(d);
                const day = Number(d.slice(8));
                return (
                  <td key={d}>
                    <button
                      type="button"
                      className={`day ${state}${d === selected ? " sel" : ""}${d === today ? " today" : ""}`}
                      disabled={state === "none"}
                      aria-pressed={d === selected}
                      aria-label={`${m} 月 ${day} 日${hint ? `，${hint}` : ""}`}
                      onClick={() => onSelect(d)}
                    >
                      <span className="day-n">{day}</span>
                      {state !== "none" && <span className="day-dot" aria-hidden>{state === "full" ? "滿" : ""}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cal-legend"><span className="lg open" />可掛號　<span className="lg full" />額滿　<span className="lg none" />休診或未開放</p>
    </div>
  );
}
