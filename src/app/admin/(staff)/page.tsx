import Link from "next/link";
import { read } from "@/lib/store";
import { activeCount } from "@/lib/booking";
import { SLOT_LABEL, addDays, dateLabel, hoursOf, nowTW } from "@/lib/schedule";
import { BookingRow } from "./BookingRow";

export default async function Bookings({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const today = nowTW().date;
  const q = (await searchParams).date;
  const date = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : today;
  const db = await read();
  const sessions = db.sessions.filter((s) => s.date === date).sort((a, b) => a.slot.localeCompare(b.slot) || a.doctor.localeCompare(b.doctor));
  const total = db.bookings.filter((b) => b.date === date && b.status !== "cancelled").length;

  return (
    <>
      <div className="admin-head">
        <h1>預約清單</h1>
        <div className="date-nav">
          <Link className="icon-btn" href={`/admin?date=${addDays(date, -1)}`} aria-label="前一天">‹</Link>
          <form className="date-pick">
            <input type="date" name="date" defaultValue={date} aria-label="選擇日期" />
            <button className="btn btn-sm btn-ghost">前往</button>
          </form>
          <Link className="icon-btn" href={`/admin?date=${addDays(date, 1)}`} aria-label="後一天">›</Link>
          {date !== today && <Link className="btn btn-sm btn-ghost" href="/admin">今天</Link>}
        </div>
      </div>
      <p className="admin-sum">{dateLabel(date)}　共 <b className="num">{total}</b> 位預約</p>

      {!sessions.length && <section className="card"><p className="muted">這天沒有門診。</p></section>}
      {sessions.map((s) => {
        const list = db.bookings.filter((b) => b.sessionId === s.id).sort((a, b) => a.number - b.number);
        const n = activeCount(db.bookings, s.id);
        return (
          <section key={s.id} className="card sess">
            <h2>
              {SLOT_LABEL[s.slot]}　{s.doctor} 醫師 <span className="num muted">{hoursOf(s)}</span>
              <span className="cap">網路掛號 <b className="num">{n}</b> / <span className="num">{s.capacity}</span>{s.closed && "・暫停中"}</span>
            </h2>
            {list.length === 0 ? (
              <p className="muted">尚無預約</p>
            ) : (
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>號</th><th>姓名</th><th>手機</th><th>生日</th><th>初/複</th><th>備註</th><th>狀態</th><th aria-label="動作" /></tr></thead>
                  <tbody>{list.map((b) => <BookingRow key={b.id} b={b} />)}</tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
