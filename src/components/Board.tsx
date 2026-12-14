"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addSlot, cancelClaim, claimSlot, deleteSlot, setClosed, type Result } from "@/app/actions";
import { AutoRefresh } from "./AutoRefresh";
import { PERIOD_LABEL, SCHEDULE_END, SCHEDULE_START, addDays, dateLabel, isPast, mondayOf, seqLabel, weekdaySun0 } from "@/lib/schedule";
import { UNITS, type UnitId } from "@/lib/units";
import type { BoardDay, BoardSession, BoardSlot } from "@/lib/board";

type Run = (p: Promise<Result>) => void;
type Now = { date: string; time: string };
const uStyle = (u: UnitId) => ({ "--u": UNITS[u].color }) as React.CSSProperties;

/** 2026-01 … 2027-12 */
const MONTHS: string[] = [];
for (let y = Number(SCHEDULE_START.slice(0, 4)); y <= Number(SCHEDULE_END.slice(0, 4)); y++)
  for (let m = 1; m <= 12; m++) MONTHS.push(`${y}-${String(m).padStart(2, "0")}`);

/** 該月第一個星期一到五所在的那週 */
function weekOfMonth(month: string) {
  let d = `${month}-01`;
  while (weekdaySun0(d) === 0 || weekdaySun0(d) === 6) d = addDays(d, 1);
  return mondayOf(d);
}

export function Board({ unit, monday, now, days }: { unit: UnitId; monday: string; now: Now; days: BoardDay[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const isNcv = unit === "ncv";

  const run: Run = (p) =>
    start(async () => {
      const r = await p;
      setMsg(r.ok ? (r.message ? { ok: true, text: r.message } : null) : { ok: false, text: r.error });
      if (r.ok) setOpen(null);
      router.refresh();
    });

  const thisMonday = mondayOf(now.date);
  const empty = days.every((d) => !d.sessions.length);
  const month = addDays(monday, 4).slice(0, 7);
  const taken = days.flatMap((d) => d.sessions.flatMap((s) => s.slots.filter((x) => x.claim)));
  const countOf = (u: UnitId) => taken.filter((x) => x.claim!.unit === u).length;
  const go = (w: string) => router.push(`/?w=${w}`);

  return (
    <main className="page wide">
      {/* 每 10 秒自動更新：別的單位約走的名額會自己出現 */}
      <AutoRefresh every={10000} />
      <div className="board-head">
        <div className="week-nav">
          <Link className="icon-btn" href={`/?w=${addDays(monday, -7)}`} aria-label="上一週">‹</Link>
          <h1>{dateLabel(monday)} ～ {dateLabel(addDays(monday, 4))}</h1>
          <Link className="icon-btn" href={`/?w=${addDays(monday, 7)}`} aria-label="下一週">›</Link>
          {monday !== thisMonday && <Link className="btn btn-sm btn-ghost" href="/">本週</Link>}
        </div>
        <div className="jump">
          <select aria-label="跳到月份" value={MONTHS.includes(month) ? month : ""} onChange={(e) => e.target.value && go(weekOfMonth(e.target.value))}>
            {!MONTHS.includes(month) && <option value="">選月份</option>}
            {MONTHS.map((m) => <option key={m} value={m}>{m.slice(0, 4)} 年 {Number(m.slice(5))} 月</option>)}
          </select>
          <input type="date" aria-label="跳到日期" min={SCHEDULE_START} max={SCHEDULE_END} onChange={(e) => e.target.value && go(mondayOf(e.target.value))} />
        </div>
        <p className="week-sum">
          本週已約
          {(["gng", "geg"] as const).map((u) => <span key={u} className="tag" style={uStyle(u)}>{UNITS[u].short} {countOf(u)}</span>)}
        </p>
      </div>
      {msg && <p className={msg.ok ? "ok-msg" : "err"} role="status" onClick={() => setMsg(null)}>{msg.text}</p>}

      <div className="week">
        {empty ? (
          <section className="card empty">
            <h2>這週沒有可約的門診</h2>
            <p className="muted">{monday < SCHEDULE_START || monday > SCHEDULE_END ? `門診只排到 ${SCHEDULE_START.slice(0, 4)}～${SCHEDULE_END.slice(0, 4)} 年。` : "這週每天都沒有開放給診所約的門診。"}</p>
          </section>
        ) : (
          days.map((d) => (
            <section key={d.date} className={`day-col${d.date === now.date ? " today" : ""}`}>
              <h2>{dateLabel(d.date)}{d.date === now.date && <small>今天</small>}</h2>
              {!d.sessions.length && <p className="muted none">無門診</p>}
              {d.sessions.map((s) => (
                <Session key={s.key} s={s} date={d.date} unit={unit} past={isPast(d.date, s.period, now)} pending={pending} run={run} open={open} setOpen={setOpen} />
              ))}
            </section>
          ))
        )}
      </div>
    </main>
  );
}

function Session({ s, date, unit, past, pending, run, open, setOpen }: {
  s: BoardSession; date: string; unit: UnitId; past: boolean; pending: boolean; run: Run; open: string | null; setOpen: (v: string | null) => void;
}) {
  const isNcv = unit === "ncv";
  const free = s.slots.filter((x) => !x.closed && !x.claim).length;
  const allClosed = s.slots.every((x) => x.closed);
  const title = `${dateLabel(date)} ${PERIOD_LABEL[s.period]} ${s.doctor}`;
  return (
    <div className={`sess${allClosed ? " closed" : ""}${past ? " is-past" : ""}`}>
      <div className="sess-h">
        <b>{PERIOD_LABEL[s.period]}</b>
        <span>{s.doctor}<small>{s.dept}</small></span>
        <em className={free && !past ? "free" : undefined}>{allClosed ? "停診" : past ? "已結束" : free ? `可約 ${free}` : "額滿"}</em>
      </div>
      {isNcv && !past && (
        <div className="sess-tools">
          {allClosed ? (
            <button className="link" disabled={pending} onClick={() => run(setClosed(s.slots.map((x) => x.id), false))}>整診重新開放</button>
          ) : (
            <button className="link" disabled={pending} onClick={() => {
              const why = prompt(`關閉 ${title} 整診？\n原因（例如：醫師出國，可空白）`, "醫師出國");
              if (why !== null) run(setClosed(s.slots.map((x) => x.id), true, why));
            }}>整診關閉</button>
          )}
          <button className="link" disabled={pending} onClick={() => run(addSlot({ date, period: s.period, dept: s.dept, doctor: s.doctor }))}>＋加開名額</button>
        </div>
      )}
      <ul className="slots">
        {s.slots.map((x) => (
          <SlotRow key={x.id} x={x} label={`${title} ${seqLabel(x.time)}`} past={past} unit={unit} pending={pending} run={run} isOpen={open === x.id} setOpen={setOpen} />
        ))}
      </ul>
    </div>
  );
}

function SlotRow({ x, label, past, unit, pending, run, isOpen, setOpen }: {
  x: BoardSlot; label: string; past: boolean; unit: UnitId; pending: boolean; run: Run; isOpen: boolean; setOpen: (v: string | null) => void;
}) {
  const isNcv = unit === "ncv";
  const c = x.claim;
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (isOpen) nameRef.current?.focus(); }, [isOpen]);
  const seq = <span className="t">{x.time}</span>;

  if (c) {
    return (
      <li className={`slot taken${x.closed ? " warn" : ""}${past ? " past" : ""}`} style={uStyle(c.unit)}>
        {seq}
        <span className="who">
          <span className="tag">{UNITS[c.unit].short}</span>
          <b>{c.patient}</b>{c.note && <small>{c.note}</small>}
          {x.closed && <small className="warn-t">醫院已關閉此名額，請改約</small>}
        </span>
        {(c.unit === unit || isNcv) && !past && (
          <span className="acts">
            <button className="link danger" disabled={pending} onClick={() => confirm(`取消 ${c.patient}・${label}？名額會重新開放。`) && run(cancelClaim(c.id))}>取消</button>
          </span>
        )}
      </li>
    );
  }

  if (x.closed) {
    return (
      <li className="slot off">
        {seq}
        <span className="who muted">關閉{x.closedReason && `・${x.closedReason}`}</span>
        {isNcv && !past && <span className="acts"><button className="link" disabled={pending} onClick={() => run(setClosed([x.id], false))}>開放</button></span>}
      </li>
    );
  }

  if (past) return <li className="slot past">{seq}<span className="who muted">未使用</span></li>;

  if (isNcv) {
    return (
      <li className="slot free">
        {seq}
        <span className="who ok-t">可約</span>
        <span className="acts">
          <button className="link" disabled={pending} onClick={() => run(setClosed([x.id], true, ""))}>關閉</button>
          <button className="link danger" disabled={pending} onClick={() => confirm(`刪除 ${label}？`) && run(deleteSlot(x.id))}>刪除</button>
        </span>
      </li>
    );
  }

  if (!isOpen) {
    return (
      <li className="slot free">
        <button className="claim-btn" onClick={() => setOpen(x.id)}>
          {seq}<span className="who">可約</span><span className="plus">約走</span>
        </button>
      </li>
    );
  }

  return (
    <li className="slot editing">
      <form
        className="claim-form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(claimSlot({ slotId: x.id, patient: f.get("patient"), note: f.get("note") }));
        }}
      >
        {seq}
        <input ref={nameRef} name="patient" required maxLength={20} placeholder="病患姓名" aria-label={`${label} 病患姓名`} />
        <input name="note" maxLength={50} placeholder="備註（例：下肢）" aria-label="備註" />
        <span className="acts">
          <button className="btn btn-sm" disabled={pending}>約走</button>
          <button type="button" className="link" onClick={() => setOpen(null)}>取消</button>
        </span>
      </form>
    </li>
  );
}
