import "server-only";
import { randomUUID } from "crypto";
import { SCHEDULE_END, addDays, weekdaySun0 } from "./schedule";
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
      for (let i = 1; i <= t.count; i++) {
        const w = { date: d, time: String(i), period: t.period, dept: t.dept, doctor: t.doctor };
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
  for (const [k, v] of want) if (!have.has(k)) db.slots.push({ id: randomUUID(), ...v, closed: false, closedReason: "", origin: "template" });
  db.syncedTo = SCHEDULE_END;
}

/**
 * 舊版資料（每 30 分鐘一格）→ 新版（PDF 上的名額）。
 * 已經約走的病患，搬到同一天、同一位醫師、同一診的名額裡。
 */
export function migrateToCounts(db: DB, from: string): boolean {
  const old = db.template as unknown as { times?: string[]; count?: number }[];
  if (!old.some((t) => t.times)) return false;
  // 範本換成 PDF 的名額數
  for (const t of db.template) {
    const doc = t.doctor;
    (t as { count: number }).count = PDF_COUNT[`${t.weekday}|${t.period}|${doc}`] ?? 1;
    delete (t as { times?: string[] }).times;
  }
  const oldSlots = db.slots.filter((s) => s.time.includes(":"));
  db.slots = db.slots.filter((s) => !s.time.includes(":"));
  syncTemplate(db, from);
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

/** 臺南醫院（NCV）約診科別：PDF 上每一行是一個名額 */
export const PDF_TEMPLATE: [number, Period, string, string, number][] = [
  [1, "am", "復健科", "張竣凱", 1],
  [2, "am", "骨科", "沈栢銓", 1],
  [2, "pm", "復健科", "張竣凱", 1],
  [3, "am", "復健科", "張竣凱", 1],
  [4, "am", "骨科", "沈栢銓", 2],
  [4, "pm", "骨科", "林恆泰", 2],
  [5, "am", "骨科", "李佳龍", 2],
];
const PDF_COUNT: Record<string, number> = Object.fromEntries(PDF_TEMPLATE.map(([w, p, , d, n]) => [`${w}|${p}|${d}`, n]));
