import Link from "next/link";
import { read } from "@/lib/store";
import { activeCount } from "@/lib/booking";
import { addDays, nowTW, shiftMonth, weekdayMon0 } from "@/lib/schedule";
import { ScheduleManager, type Row } from "./ScheduleManager";

export default async function Schedule({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const today = nowTW().date;
  const q = (await searchParams).month;
  const month = q && /^\d{4}-\d{2}$/.test(q) ? q : today.slice(0, 7);
  const db = await read();
  const rows: Row[] = db.sessions
    .filter((s) => s.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot) || a.doctor.localeCompare(b.doctor))
    .map((s) => ({ ...s, booked: activeCount(db.bookings, s.id) }));
  const doctors = [...new Set(db.sessions.map((s) => s.doctor))].sort();
  const lastDate = db.sessions.reduce((m, s) => (s.date > m ? s.date : m), "");
  const thisMonday = addDays(today, -weekdayMon0(today));

  return (
    <>
      <div className="admin-head">
        <h1>門診與名額</h1>
        <div className="date-nav">
          <Link className="icon-btn" href={`/admin/schedule?month=${shiftMonth(month, -1)}`} aria-label="上個月">‹</Link>
          <b className="num">{month.replace("-", " / ")}</b>
          <Link className="icon-btn" href={`/admin/schedule?month=${shiftMonth(month, 1)}`} aria-label="下個月">›</Link>
        </div>
      </div>
      <p className="admin-sum">門診表目前排到 <b className="num">{lastDate || "—"}</b>。病人可以預約今天起 28 天內、有排醫師的診。</p>
      <ScheduleManager key={month} month={month} rows={rows} doctors={doctors} thisMonday={thisMonday} />
    </>
  );
}
