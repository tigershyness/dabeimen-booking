"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addSlot, cancelClaim, claimSlot, deleteSlot, setClosed, type Result } from "@/app/actions";
import { AutoRefresh } from "./AutoRefresh";
import { PERIOD_LABEL, SCHEDULE_END, SCHEDULE_START, WEEKDAY_SUN0, addDays, currentMonday, dateLabel, isPast, mondayOf, seqLabel, weekdaySun0 } from "@/lib/schedule";
import { UNITS, type UnitId } from "@/lib/units";
import type { BoardDay, BoardSession, BoardSlot } from "@/lib/board";

type Run = (p: Promise<Result>) => void;
type Now = { date: string; time: string };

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

  const thisMonday = currentMonday(now.date);
  const empty = days.every((d) => !d.sessions.length);
  const month = addDays(monday, 4).slice(0, 7);
  const taken = days.flatMap((d) => d.sessions.flatMap((s) => s.slots.filter((x) => x.claim)));
  const countOf = (u: UnitId) => taken.filter((x) => x.claim!.unit === u).length;
  const go = (w: string) => router.push(`/?w=${w}`);

  return (
    <main className="board container">
      {/* 每 10 秒自動更新：別的單位約走的名額會自己出現 */}
      <AutoRefresh every={10000} />
      <div className="board-bar">
        <div className="week-title">
          <Link className="btn" href={`/?w=${addDays(monday, -7)}`}>上一週</Link>
          <h1>{short(monday)} 到 {short(addDays(monday, 4))}</h1>
          <Link className="btn" href={`/?w=${addDays(monday, 7)}`}>下一週</Link>
          {monday !== thisMonday && <Link className="link" href="/">回到本週</Link>}
        </div>
        <div className="jump">
          <select aria-label="跳到月份" value={MONTHS.includes(month) ? month : ""} onChange={(e) => e.target.value && go(weekOfMonth(e.target.value))}>
            {!MONTHS.includes(month) && <option value="">選月份</option>}
            {MONTHS.map((m) => <option key={m} value={m}>{m.slice(0, 4)} 年 {Number(m.slice(5))} 月</option>)}
          </select>
          <input type="date" aria-label="跳到日期" min={SCHEDULE_START} max={SCHEDULE_END} onChange={(e) => e.target.value && go(mondayOf(e.target.value))} />
        </div>
        <p className="tally">
          本週已約
          {(["gng", "geg"] as const).map((u) => <span key={u} className="stamp stamp--still" data-unit={u}>{UNITS[u].short} {countOf(u)}</span>)}
        </p>
      </div>
      {msg && <p className={`note ${msg.ok ? "note--ok" : "note--err"}`} role="status" onClick={() => setMsg(null)}>{msg.text}</p>}

      <div className="organiser">
        {empty ? (
          <div className="empty">
            <h2>這週沒有可約的門診</h2>
            <p className="muted">{monday < SCHEDULE_START || monday > SCHEDULE_END ? `門診只排到 ${SCHEDULE_START.slice(0, 4)} 到 ${SCHEDULE_END.slice(0, 4)} 年。` : "這週每天都沒有開放給診所約的門診。"}</p>
            <Link className="btn" href="/">回到本週</Link>
          </div>
        ) : (
          days.map((d) => (
            <section key={d.date} className={`tray${d.date === now.date ? " is-today" : ""}${d.holiday ? " is-holiday" : ""}`} data-dow={weekdaySun0(d.date)} aria-label={dateLabel(d.date)}>
              <header className="lid">
                <span className="dow">週{WEEKDAY_SUN0[weekdaySun0(d.date)]}</span>
                <span className="date">{short(d.date)}</span>
                {d.date === now.date && <span className="today">今天</span>}
                {d.holiday && <span className="holiday">{d.holiday}</span>}
              </header>
              {!d.sessions.length && <p className="none">無門診</p>}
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

const short = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;

function Session({ s, date, unit, past, pending, run, open, setOpen }: {
  s: BoardSession; date: string; unit: UnitId; past: boolean; pending: boolean; run: Run; open: string | null; setOpen: (v: string | null) => void;
}) {
  const isNcv = unit === "ncv";
  const free = s.slots.filter((x) => !x.closed && !x.claim).length;
  const allClosed = s.slots.every((x) => x.closed);
  const title = `${dateLabel(date)} ${PERIOD_LABEL[s.period]} ${s.doctor}`;
  return (
    <div className={`sess${past ? " is-past" : ""}`}>
      <div className="sess-h">
        <span className="period">{PERIOD_LABEL[s.period]}</span>
        <h3>{s.doctor}</h3>
        <span className="dept">{s.dept}</span>
        <span className={`avail${free && !past && !allClosed ? " is-open" : ""}`}>{allClosed ? "停診" : past ? "已結束" : free ? `可約 ${free}` : "額滿"}</span>
      </div>
      {isNcv && !past && (
        <div className="sess-tools">
          {allClosed ? (
            <button type="button" className="link" disabled={pending} onClick={() => run(setClosed(s.slots.map((x) => x.id), false))}>整診重新開放</button>
          ) : (
            <button type="button" className="link" disabled={pending} onClick={() => {
              const why = prompt(`關閉 ${title} 整診？\n原因（例如：醫師出國，可空白）`, "醫師出國");
              if (why !== null) run(setClosed(s.slots.map((x) => x.id), true, why));
            }}>整診關閉</button>
          )}
          <button type="button" className="link" disabled={pending} onClick={() => {
            const t = prompt(`${title} 要加開哪個時間？（例如 11:00）`, "");
            if (t) run(addSlot({ date, period: s.period, dept: s.dept, doctor: s.doctor, time: t }));
          }}>加開時段</button>
        </div>
      )}
      <ul className="labels">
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
  const seq = <span className="seq">{seqLabel(x.time)}</span>;

  if (c) {
    return (
      <li className={`label${c.unit === unit ? " is-mine" : ""}${x.closed ? " is-warn" : ""}`}>
        <div className="label-top">
          {seq}
          <span className="stamp" data-unit={c.unit}>{UNITS[c.unit].short}</span>
          {(c.unit === unit || isNcv) && !past && (
            <span className="acts">
              <button type="button" className="link link--quiet" disabled={pending} onClick={() => confirm(`取消 ${c.patient}，${label}？名額會重新開放。`) && run(cancelClaim(c.id))}>取消</button>
            </span>
          )}
        </div>
        <span className="who">{c.patient}</span>
        {c.note && <span className="memo">{c.note}</span>}
        {x.closed && <span className="warn">醫院已關閉這個名額，請改約</span>}
      </li>
    );
  }

  if (x.closed) {
    return (
      <li className="slot-row is-closed">
        {seq}
        <span className="grow">關閉{x.closedReason && `，${x.closedReason}`}</span>
        {isNcv && !past && <button type="button" className="link" disabled={pending} onClick={() => run(setClosed([x.id], false))}>開放</button>}
      </li>
    );
  }

  if (past) return <li className="slot-row is-unused">{seq}<span className="grow">未使用</span></li>;

  if (isNcv) {
    return (
      <li className="slot-row is-free">
        {seq}
        <span className="grow">可約</span>
        <button type="button" className="link" disabled={pending} onClick={() => run(setClosed([x.id], true, ""))}>關閉</button>
        <button type="button" className="link link--quiet" disabled={pending} onClick={() => confirm(`刪除 ${label}？`) && run(deleteSlot(x.id))}>刪除</button>
      </li>
    );
  }

  if (!isOpen) {
    return (
      <li>
        <button type="button" className="key" onClick={() => setOpen(x.id)}>
          <span className="t">{seqLabel(x.time)}</span><span className="act">＋ 約這個時段</span>
        </button>
      </li>
    );
  }

  return (
    <li>
      <form
        className="claim"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(claimSlot({ slotId: x.id, patient: f.get("patient"), note: f.get("note") }));
        }}
      >
        {seq}
        <input ref={nameRef} name="patient" required maxLength={20} autoComplete="off" placeholder="病患姓名" aria-label={`${label} 病患姓名`} />
        <input name="note" maxLength={50} autoComplete="off" placeholder="備註，例如下肢" aria-label="備註" />
        <div className="row">
          <button type="submit" className="btn btn--primary" disabled={pending}>約走</button>
          <button type="button" className="btn" onClick={() => setOpen(null)}>取消</button>
        </div>
      </form>
    </li>
  );
}
