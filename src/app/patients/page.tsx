import type { Metadata } from "next";
import Link from "next/link";
import { requireUnit } from "@/lib/auth";
import { read } from "@/lib/store";
import { PERIOD_LABEL, addDays, dateLabel, isDate, mondayOf, nowTW, seqLabel, stampTW } from "@/lib/schedule";
import { UNITS, type ClinicId } from "@/lib/units";
import { TopBar } from "@/components/TopBar";
import { AutoRefresh } from "@/components/AutoRefresh";

export const metadata: Metadata = { title: "已約病患" };
export const dynamic = "force-dynamic";

const RANGES = [
  { v: "7", label: "7 天" },
  { v: "14", label: "14 天" },
  { v: "30", label: "30 天" },
  { v: "all", label: "全部" },
];

export default async function Patients({ searchParams }: { searchParams: Promise<{ from?: string; days?: string; unit?: string }> }) {
  const me = await requireUnit();
  const q = await searchParams;
  const today = nowTW().date;
  const from = isDate(q.from) ? q.from : today;
  const days = RANGES.some((r) => r.v === q.days) ? q.days! : "14";
  const to = days === "all" ? "9999-12-31" : addDays(from, Number(days) - 1);
  const unit = q.unit === "gng" || q.unit === "geg" ? (q.unit as ClinicId) : null;

  const db = await read();
  const slots = new Map(db.slots.map((s) => [s.id, s]));
  const rows = db.claims
    .filter((c) => c.status === "active" && (!unit || c.unit === unit))
    .map((c) => ({ c, s: slots.get(c.slotId)! }))
    .filter(({ s }) => s && s.date >= from && s.date <= to)
    .sort((a, b) => a.s.date.localeCompare(b.s.date) || a.s.period.localeCompare(b.s.period) || a.s.doctor.localeCompare(b.s.doctor) || Number(a.s.time) - Number(b.s.time));

  const byDate = new Map<string, typeof rows>();
  for (const r of rows) byDate.set(r.s.date, [...(byDate.get(r.s.date) ?? []), r]);
  const count = (u: ClinicId) => rows.filter((r) => r.c.unit === u).length;
  const link = (p: Record<string, string | null>) => {
    const u = new URLSearchParams();
    const all = { from: from === today ? null : from, days: days === "14" ? null : days, unit, ...p };
    for (const [k, v] of Object.entries(all)) if (v) u.set(k, v);
    const s = u.toString();
    return `/patients${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <TopBar unit={me} current="patients" />
      <AutoRefresh />
      <main className="page">
        <div className="pt-head">
          <h1 className="title">已約病患</h1>
          <form className="jump">
            <input type="date" name="from" defaultValue={from} aria-label="從哪一天開始" />
            {days !== "14" && <input type="hidden" name="days" value={days} />}
            {unit && <input type="hidden" name="unit" value={unit} />}
            <button className="btn btn-sm btn-ghost">查看</button>
          </form>
        </div>
        <div className="filters">
          <span className="seg-links" aria-label="範圍">
            {RANGES.map((r) => <Link key={r.v} href={link({ days: r.v === "14" ? null : r.v })} aria-current={days === r.v ? "true" : undefined}>{r.label}</Link>)}
          </span>
          <span className="seg-links" aria-label="診所">
            <Link href={link({ unit: null })} aria-current={!unit ? "true" : undefined}>全部</Link>
            {(["gng", "geg"] as const).map((u) => <Link key={u} href={link({ unit: u })} aria-current={unit === u ? "true" : undefined}>{UNITS[u].short}</Link>)}
          </span>
        </div>
        <div className="stats">
          <div className="stat"><b>{rows.length}</b><span>位病患</span></div>
          {(["gng", "geg"] as const).map((u) => (
            <div key={u} className="stat" style={{ "--u": UNITS[u].color } as React.CSSProperties}><b>{count(u)}</b><span>{UNITS[u].short}</span></div>
          ))}
        </div>
        <p className="muted sub">{dateLabel(from)} 起{days === "all" ? "所有" : ` ${days} 天內`}的約診，每 15 秒自動更新。</p>

        {!rows.length && <section className="card empty"><p className="muted">這段期間還沒有病患約診。</p></section>}
        {[...byDate].map(([date, list]) => (
          <section key={date} className={`card pt-day${date === today ? " today" : ""}`}>
            <h2>
              <Link href={`/?w=${mondayOf(date)}`}>{dateLabel(date)}</Link>
              {date === today && <small>今天</small>}
              <span className="muted">{list.length} 位</span>
            </h2>
            <div className="table-wrap">
              <table className="tbl pt">
                <thead><tr><th>時段</th><th>醫師</th><th>病患</th><th>診所</th><th>備註</th><th>約診時間</th></tr></thead>
                <tbody>
                  {list.map(({ c, s }) => (
                    <tr key={c.id} className={s.closed ? "warn" : undefined}>
                      <td className="t">{PERIOD_LABEL[s.period]}<small>{seqLabel(s.time)}</small></td>
                      <td>{s.doctor}<small>{s.dept}</small></td>
                      <td><b>{c.patient}</b></td>
                      <td><span className="tag" style={{ "--u": UNITS[c.unit].color } as React.CSSProperties}>{UNITS[c.unit].short}</span></td>
                      <td>{c.note}{s.closed && <span className="warn-t">醫院已關閉此時段{s.closedReason && `（${s.closedReason}）`}</span>}</td>
                      <td className="muted">{stampTW(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </main>
    </>
  );
}
