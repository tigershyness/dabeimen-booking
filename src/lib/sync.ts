import "server-only";
import { randomUUID } from "crypto";
import { SCHEDULE_END, addDays, weekdaySun0 } from "./schedule";
import type { TemplateSession } from "./types";
import { holidayOf } from "./holidays";
import type { DB, Period } from "./types";

type Want = { date: string; time: string; period: Period; dept: string; doctor: string };
const keyOf = (x: { date: string; period: Period; doctor: string; time: string }) => `${x.date}|${x.period}|${x.doctor}|${x.time}`;

/**
 * 依每週範本，把 from～SCHEDULE_END 每個星期一到五的名額準備好。
 * - 範本有、資料裡沒有 → 新增
 * - 範本已經拿掉的名額 → 沒人約、也沒被醫院關閉的就移除；有人約的保留，讓大家看得到
 * - 臺南醫院刪掉或關閉的名額不會被改回來
 */
export function syncTemplate(db: DB, from: string) {
  const want = new Map<string, Want>();
  for (let d = from; d <= SCHEDULE_END; d = addDays(d, 1)) {
    const wd = weekdaySun0(d);
    for (const t of db.template.filter((x) => x.weekday === wd))
      for (const time of t.times) {
        const w = { date: d, time, period: t.period, dept: t.dept, doctor: t.doctor };
        want.set(keyOf(w), w);
      }
  }
  const claimed = new Set(db.claims.filter((c) => c.status === "active").map((c) => c.slotId));
  const have = new Set<string>();
  db.slots = db.slots.filter((s) => {
    const k = keyOf(s);
    have.add(k);
    if (s.date < from || s.origin !== "template" || want.has(k)) return true;
    return claimed.has(s.id) || s.closed || !!s.deleted;
  });
  for (const [k, v] of want) {
    if (have.has(k)) continue;
    const h = holidayOf(v.date);
    db.slots.push({ id: randomUUID(), ...v, closed: !!h, closedReason: h ? `國定假日：${h}` : "", origin: "template" });
  }
  db.syncedTo = SCHEDULE_END;
}

/**
 * 舊版資料（每 30 分鐘一格）→ 新版（PDF 上的名額）。
 * 已經約走的病患，搬到同一天、同一位醫師、同一診的名額裡。
 */
export function migrateToCounts(db: DB, from: string): boolean {
  const old = db.template as unknown as { times?: string[]; count?: number }[];
  if (db.v || !old.some((t) => t.times)) return false;
  // 範本換成 PDF 的名額數
  for (const t of db.template) {
    const doc = t.doctor;
    (t as unknown as { count: number }).count = PDF_COUNT[`${t.weekday}|${t.period}|${doc}`] ?? 1;
    delete (t as { times?: string[] }).times;
  }
  const oldSlots = db.slots.filter((s) => s.time.includes(":"));
  db.slots = db.slots.filter((s) => !s.time.includes(":"));
  migrateToTimes(db, from, true);
  for (const c of db.claims) {
    const o = oldSlots.find((s) => s.id === c.slotId);
    if (!o) continue;
    const taken = new Set(db.claims.filter((x) => x.status === "active" && x !== c).map((x) => x.slotId));
    let target = db.slots.find((s) => s.date === o.date && s.period === o.period && s.doctor === o.doctor && !taken.has(s.id) && !s.deleted);
    if (!target) {
      // 沒有對應的名額：補一個，讓這筆約診不會消失
      target = { ...o, id: randomUUID(), time: String(db.slots.filter((s) => s.date === o.date && s.doctor === o.doctor && s.period === o.period).length + 1), origin: "manual" };
      db.slots.push(target);
    }
    c.slotId = target.id;
    delete (c as { booked?: boolean }).booked;
  }
  db.events = db.events.filter((e) => (e.kind as string) !== "chat" && (e.kind as string) !== "booked" && (e.kind as string) !== "publish");
  return true;
}

/**
 * 名額序號（"1"、"2"）→ PDF 上的約診時間（"10:00"、"10:30"）。
 * 已經約走的病患留在同一格，只是那一格從「名額 1」變成第一個時間。
 */
export function migrateToTimes(db: DB, from: string, force = false): boolean {
  const old = db.template as unknown as (TemplateSession & { count?: number })[];
  if (!force && (db.v ?? 0) >= 3) return false;
  for (const t of old) {
    if (!Array.isArray(t.times)) t.times = PDF_TIMES[`${t.weekday}|${t.period}|${t.doctor}`] ?? defaultTimes(t.period, t.count ?? 1);
    delete t.count;
  }
  for (const sl of db.slots) {
    if (sl.time.includes(":")) continue;
    const t = db.template.find((x) => x.weekday === weekdaySun0(sl.date) && x.period === sl.period && x.doctor === sl.doctor);
    const time = t?.times[Number(sl.time) - 1];
    if (time && !db.slots.some((o) => o !== sl && o.date === sl.date && o.period === sl.period && o.doctor === sl.doctor && o.time === time)) sl.time = time;
  }
  syncTemplate(db, from);
  db.v = 3;
  return true;
}

const defaultTimes = (p: Period, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const m = (p === "am" ? 9 * 60 + 30 : 15 * 60 + 30) + i * 30;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  });

/** 臺南醫院（NCV）約診時間：依 PDF，每個時間開放一位病患 */
export const PDF_TEMPLATE: [number, Period, string, string, string[]][] = [
  [1, "am", "復健科", "張竣凱", ["10:00", "10:30"]],
  [2, "am", "骨科", "沈栢銓", ["09:30", "10:00"]],
  [2, "pm", "復健科", "張竣凱", ["15:30", "16:00"]],
  [3, "am", "復健科", "張竣凱", ["10:00", "10:30"]],
  [4, "am", "骨科", "沈栢銓", ["10:00", "10:30"]],
  [4, "pm", "骨科", "林恆泰", ["15:30", "16:00"]],
  [5, "am", "骨科", "李佳龍", ["09:30", "10:00"]],
];
const PDF_TIMES: Record<string, string[]> = Object.fromEntries(PDF_TEMPLATE.map(([w, p, , d, t]) => [`${w}|${p}|${d}`, t]));
const PDF_COUNT: Record<string, number> = Object.fromEntries(PDF_TEMPLATE.map(([w, p, , d, t]) => [`${w}|${p}|${d}`, t.length]));

/** 第一次加入國定假日：把今天以後、落在假日的時段關閉（臺南醫院之後可以再開放） */
export function closeHolidays(db: DB, from: string): boolean {
  if ((db.v ?? 0) >= 4) return false;
  for (const sl of db.slots) {
    const h = holidayOf(sl.date);
    if (h && sl.date >= from && !sl.closed && !sl.deleted) { sl.closed = true; sl.closedReason = `國定假日：${h}`; }
  }
  db.v = 4;
  return true;
}
