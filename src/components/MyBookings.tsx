"use client";

import { useState, useTransition } from "react";
import { cancelMyBooking, findMyBookings, type MyBooking } from "@/app/actions";
import { SLOT_LABEL, dateLabel } from "@/lib/schedule";
import { STATUS_LABEL } from "@/lib/types";

export function MyBookings() {
  const [who, setWho] = useState<{ phone: string; birthday: string } | null>(null);
  const [list, setList] = useState<MyBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const search = (q: { phone: string; birthday: string }) =>
    start(async () => {
      setError(null);
      const r = await findMyBookings(q);
      if (r.ok) { setWho(q); setList(r.data); } else setError(r.error);
    });

  return (
    <section className="card">
      <h1 className="step-title">查詢／取消預約</h1>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          search({ phone: String(f.get("phone") ?? ""), birthday: String(f.get("birthday") ?? "") });
        }}
      >
        <label className="field">
          <span>手機</span>
          <input name="phone" required inputMode="tel" autoComplete="tel" placeholder="0912345678" />
        </label>
        <label className="field">
          <span>出生日期</span>
          <input name="birthday" type="date" required />
        </label>
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn btn-lg" disabled={pending}>{pending ? "查詢中…" : "查詢"}</button>
      </form>

      {list && (
        <div className="my-list" aria-live="polite">
          {list.length === 0 ? (
            <p className="muted">查不到今天以後的預約。請確認手機與出生日期和掛號時填的相同。</p>
          ) : (
            <ul>
              {list.map((b) => (
                <li key={b.code} className={`my-item ${b.status}`}>
                  <div className="my-num"><span className="num">{b.number}</span><small>號</small></div>
                  <div className="my-main">
                    <b>{dateLabel(b.date)} {SLOT_LABEL[b.slot]}</b>
                    <span>{b.doctor} 醫師　<span className="num">{b.hours}</span></span>
                    <span className="muted">{b.name}・代碼 <span className="num">{b.code}</span>・{STATUS_LABEL[b.status]}</span>
                  </div>
                  {b.cancellable && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={pending}
                      onClick={() => {
                        if (!who || !confirm(`確定取消 ${dateLabel(b.date)} ${SLOT_LABEL[b.slot]} ${b.number} 號？取消後號碼不會保留。`)) return;
                        start(async () => {
                          const r = await cancelMyBooking({ ...who, code: b.code });
                          if (!r.ok) { setError(r.error); return; }
                          const again = await findMyBookings(who);
                          if (again.ok) setList(again.data);
                        });
                      }}
                    >
                      取消
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
