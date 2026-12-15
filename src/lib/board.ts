import "server-only";
import { addDays, byTime } from "./schedule";
import type { Claim, DB, Period } from "./types";
import { holidayOf } from "./holidays";
import type { UnitId } from "./units";

export type BoardSlot = {
  id: string; time: string; closed: boolean; closedReason: string;
  claim: Pick<Claim, "id" | "unit" | "patient" | "note"> | null;
};
export type BoardSession = { key: string; period: Period; dept: string; doctor: string; slots: BoardSlot[] };
export type BoardDay = { date: string; holiday?: string; sessions: BoardSession[] };

export function buildWeek(db: DB, monday: string): { days: BoardDay[] } {
  const claims = new Map(db.claims.filter((c) => c.status === "active").map((c) => [c.slotId, c]));
  const days: BoardDay[] = [];
  for (let i = 0; i < 5; i++) {
    const date = addDays(monday, i);
    const map = new Map<string, BoardSession>();
    for (const s of db.slots.filter((x) => x.date === date && !x.deleted).sort((a, b) => byTime(a.time, b.time))) {
      const key = `${s.period}|${s.doctor}|${s.dept}`;
      const sess = map.get(key) ?? { key, period: s.period, dept: s.dept, doctor: s.doctor, slots: [] };
      const c = claims.get(s.id);
      sess.slots.push({ id: s.id, time: s.time, closed: s.closed, closedReason: s.closedReason, claim: c ? { id: c.id, unit: c.unit, patient: c.patient, note: c.note } : null });
      map.set(key, sess);
    }
    days.push({ date, holiday: holidayOf(date), sessions: [...map.values()].sort((a, b) => a.period.localeCompare(b.period) || a.doctor.localeCompare(b.doctor)) });
  }
  return { days };
}

export type Viewer = UnitId;
