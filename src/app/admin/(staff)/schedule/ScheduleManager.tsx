"use client";

import { useState, useTransition } from "react";
import { addSession, copyWeek, deleteSession, editSession, type AdminResult } from "../../actions";
import { DEFAULT_CAPACITY, DEFAULT_HOURS, SLOT_LABEL, dateLabel } from "@/lib/schedule";
import type { Session } from "@/lib/types";

export type Row = Session & { booked: number };

export function ScheduleManager({ month, rows, doctors, thisMonday }: { month: string; rows: Row[]; doctors: string[]; thisMonday: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const run = (p: Promise<AdminResult>, okText: string) =>
    start(async () => {
      const r = await p;
      setMsg(r.ok ? { ok: true, text: r.message ?? okText } : { ok: false, text: r.error });
    });

  const byDate = new Map<string, Row[]>();
  for (const r of rows) byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);

  return (
    <>
      {msg && <p className={msg.ok ? "ok-msg" : "err"} role="status">{msg.text}</p>}
      <div className="tools">
        <form
          className="card tool"
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            run(addSession(f), "已新增門診");
          }}
        >
          <h2>新增一診</h2>
          <div className="row">
            <label className="field"><span>日期</span><input type="date" name="date" required defaultValue={`${month}-01`} /></label>
            <label className="field"><span>時段</span>
              <select name="slot">{(["am", "pm"] as const).map((s) => <option key={s} value={s}>{SLOT_LABEL[s]}（{DEFAULT_HOURS[s]}）</option>)}</select>
            </label>
          </div>
          <div className="row">
            <label className="field"><span>醫師</span><input name="doctor" list="doctors" required /></label>
            <label className="field"><span>名額</span><input name="capacity" type="number" min={0} max={200} defaultValue={DEFAULT_CAPACITY} required /></label>
          </div>
          <label className="field"><span>特別時間 <em>（選填，例如 15:00~17:00）</em></span><input name="hours" placeholder="空白＝預設時間" /></label>
          <datalist id="doctors">{doctors.map((d) => <option key={d} value={d} />)}</datalist>
          <button className="btn" disabled={pending}>新增</button>
        </form>

        <form
          className="card tool"
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            run(copyWeek(f), "已複製");
          }}
        >
          <h2>照抄整週門診</h2>
          <p className="muted">把某一週的醫師排班，原樣複製到後面幾週。已經排好的診不會重複。</p>
          <div className="row">
            <label className="field"><span>來源週（選那週的星期一）</span><input type="date" name="monday" required defaultValue={thisMonday} /></label>
            <label className="field"><span>往後幾週</span><input type="number" name="weeks" min={1} max={12} defaultValue={4} required /></label>
          </div>
          <button className="btn" disabled={pending}>複製</button>
        </form>
      </div>

      {!rows.length && <section className="card"><p className="muted">這個月還沒有門診。</p></section>}
      {[...byDate].map(([date, list]) => (
        <section key={date} className="card day-block">
          <h2>{dateLabel(date)}</h2>
          <ul className="sess-list">
            {list.map((r) => <SessionRow key={r.id} r={r} pending={pending} run={run} />)}
          </ul>
        </section>
      ))}
    </>
  );
}

function SessionRow({ r, pending, run }: { r: Row; pending: boolean; run: (p: Promise<AdminResult>, ok: string) => void }) {
  const [cap, setCap] = useState(String(r.capacity));
  const [hours, setHours] = useState(r.hours);
  const dirty = cap !== String(r.capacity) || hours !== r.hours;
  return (
    <li className={r.closed ? "closed" : undefined}>
      <span className="sl-when"><b>{SLOT_LABEL[r.slot]}</b> {r.doctor}</span>
      <label className="mini">時間<input value={hours} onChange={(e) => setHours(e.target.value)} placeholder={DEFAULT_HOURS[r.slot]} /></label>
      <label className="mini">名額<input type="number" min={0} max={200} value={cap} onChange={(e) => setCap(e.target.value)} /></label>
      <span className="muted">已約 <b className="num">{r.booked}</b></span>
      <span className="acts">
        {dirty && <button className="btn btn-sm" disabled={pending} onClick={() => run(editSession(r.id, { capacity: cap, hours, closed: !!r.closed }), "已儲存")}>儲存</button>}
        <button className="btn btn-sm btn-ghost" disabled={pending} onClick={() => run(editSession(r.id, { capacity: r.capacity, hours: r.hours, closed: !r.closed }), r.closed ? "已恢復網路掛號" : "已暫停網路掛號")}>
          {r.closed ? "恢復掛號" : "暫停掛號"}
        </button>
        <button className="btn btn-sm btn-ghost danger" disabled={pending} onClick={() => confirm(`刪除 ${dateLabel(r.date)} ${SLOT_LABEL[r.slot]} ${r.doctor} 這一診？`) && run(deleteSession(r.id), "已刪除")}>刪除</button>
      </span>
    </li>
  );
}
