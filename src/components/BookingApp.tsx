"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createBooking, type Confirmation } from "@/app/actions";
import { MonthCalendar, type DayInfo } from "./MonthCalendar";
import { SLOT_LABEL, dateLabel } from "@/lib/schedule";
import type { PublicSession, VisitType } from "@/lib/types";

export function BookingApp({ sessions, today }: { sessions: PublicSession[]; today: string }) {
  const router = useRouter();
  const byDate = useMemo(() => {
    const m = new Map<string, PublicSession[]>();
    for (const s of sessions) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return m;
  }, [sessions]);
  const firstOpen = sessions.find((s) => s.open)?.date ?? null;
  const lastDate = sessions.at(-1)?.date ?? today;

  const [month, setMonth] = useState((firstOpen ?? today).slice(0, 7));
  const [date, setDate] = useState<string | null>(firstOpen);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [done, setDone] = useState<Confirmation | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const info = (d: string): DayInfo => {
    const list = byDate.get(d);
    if (!list?.length) return { state: "none", hint: "休診或未開放" };
    if (list.some((s) => s.open)) return { state: "open", hint: "可掛號" };
    return { state: "full", hint: "額滿或已結束" };
  };
  const session = sessions.find((s) => s.id === sessionId) ?? null;

  if (done) return <Done c={done} onAgain={() => { setDone(null); setSessionId(null); router.refresh(); }} />;

  if (!sessions.length) {
    return (
      <section className="card empty">
        <h1>目前沒有開放網路掛號的門診</h1>
        <p>新的門診表公布後就會開放，請稍後再來，或直接來電預約。</p>
      </section>
    );
  }

  return (
    <div className="book">
      <section className="card step">
        <h1 className="step-title"><span className="step-n">1</span>選擇看診日期</h1>
        <MonthCalendar
          month={month}
          onMonth={setMonth}
          minMonth={today.slice(0, 7)}
          maxMonth={lastDate.slice(0, 7)}
          selected={date}
          onSelect={(d) => { setDate(d); setSessionId(null); }}
          info={info}
          today={today}
        />
      </section>

      <section className="card step" aria-live="polite">
        <h2 className="step-title"><span className="step-n">2</span>選擇時段與醫師</h2>
        {!date ? (
          <p className="muted">請先在月曆上選一天。</p>
        ) : (
          <>
            <p className="picked">{dateLabel(date)}</p>
            <ul className="slots">
              {(byDate.get(date) ?? []).map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={`slot${s.id === sessionId ? " sel" : ""}`}
                    disabled={!s.open}
                    aria-pressed={s.id === sessionId}
                    onClick={() => { setSessionId(s.id); setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }}
                  >
                    <span className="slot-when"><b>{SLOT_LABEL[s.slot]}</b><span className="num">{s.hours}</span></span>
                    <span className="slot-doc">{s.doctor} 醫師</span>
                    <span className={`slot-left${s.open ? "" : " off"}`}>{s.open ? <>剩 <b className="num">{s.remaining}</b> 位</> : s.remaining === 0 ? "額滿" : "已截止"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div ref={formRef} className="form-anchor">
        {session && <BookingForm key={session.id} session={session} onDone={setDone} onStale={() => router.refresh()} />}
      </div>
    </div>
  );
}

function BookingForm({ session, onDone, onStale }: { session: PublicSession; onDone: (c: Confirmation) => void; onStale: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [visitType, setVisitType] = useState<VisitType | "">("");

  return (
    <section className="card step">
      <h2 className="step-title"><span className="step-n">3</span>填寫掛號資料</h2>
      <p className="picked">{dateLabel(session.date)} {SLOT_LABEL[session.slot]}　{session.doctor} 醫師</p>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setError(null);
          start(async () => {
            const r = await createBooking({
              sessionId: session.id,
              name: f.get("name"), phone: f.get("phone"), birthday: f.get("birthday"),
              visitType, note: f.get("note") ?? "",
            });
            if (r.ok) onDone(r.data);
            else { setError(r.error); if (/額滿|結束|找不到/.test(r.error)) onStale(); }
          });
        }}
      >
        <fieldset className="seg">
          <legend>初診或複診</legend>
          {(["first", "return"] as const).map((v) => (
            <label key={v} className={visitType === v ? "on" : undefined}>
              <input type="radio" name="visitType" value={v} required checked={visitType === v} onChange={() => setVisitType(v)} />
              {v === "first" ? "初診（第一次來）" : "複診"}
            </label>
          ))}
        </fieldset>
        <label className="field">
          <span>姓名</span>
          <input name="name" required maxLength={30} autoComplete="name" />
        </label>
        <label className="field">
          <span>手機</span>
          <input name="phone" required inputMode="tel" autoComplete="tel" placeholder="0912345678" pattern="09[0-9\-\s]{8,12}" title="09 開頭的 10 碼手機號碼" />
        </label>
        <label className="field">
          <span>出生日期</span>
          <input name="birthday" type="date" required min="1900-01-01" max={new Date().toISOString().slice(0, 10)} />
          <small>查詢或取消預約時，用手機＋出生日期確認是本人</small>
        </label>
        <label className="field">
          <span>想看的問題 <em>（選填）</em></span>
          <textarea name="note" rows={2} maxLength={200} placeholder="例如：右膝疼痛兩週" />
        </label>
        {error && <p className="err" role="alert">{error}</p>}
        <button type="submit" className="btn btn-lg" disabled={pending}>{pending ? "預約中…" : "確認掛號"}</button>
        <p className="fine">送出即表示同意診所使用以上資料安排看診與聯絡您。</p>
      </form>
    </section>
  );
}

function Done({ c, onAgain }: { c: Confirmation; onAgain: () => void }) {
  return (
    <section className="card done" aria-live="polite">
      <p className="done-kicker">掛號成功</p>
      <p className="done-num"><span className="num">{c.number}</span><small>號</small></p>
      <dl className="done-info">
        <div><dt>日期</dt><dd>{dateLabel(c.date)}</dd></div>
        <div><dt>時段</dt><dd>{SLOT_LABEL[c.slot]}　<span className="num">{c.hours}</span></dd></div>
        <div><dt>醫師</dt><dd>{c.doctor} 醫師</dd></div>
        <div><dt>預約代碼</dt><dd className="code num">{c.code}</dd></div>
      </dl>
      <p className="muted">請在看診時間內到櫃台報到，並攜帶健保卡。看診號碼為預約順序，實際叫號以現場為準。</p>
      <div className="done-act">
        <Link className="btn btn-ghost" href="/my">查詢／取消預約</Link>
        <button type="button" className="btn" onClick={onAgain}>再掛一個號</button>
      </div>
    </section>
  );
}
