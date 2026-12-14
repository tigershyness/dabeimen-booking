import "server-only";
import { addDays, BOOK_AHEAD_DAYS, endMinutes, hoursOf, nowTW } from "./schedule";
import type { Booking, PublicSession, Session } from "./types";

export const activeCount = (bookings: Booking[], sessionId: string) =>
  bookings.filter((b) => b.sessionId === sessionId && b.status !== "cancelled").length;

/** 這一診現在能不能網路掛號；不能的話回傳原因 */
export function closedReason(s: Session, bookings: Booking[], now = nowTW()): string | null {
  if (s.closed) return "這一診暫停網路掛號，請來電預約";
  if (s.date < now.date) return "這一診已經結束";
  if (s.date === now.date && now.minutes >= endMinutes(hoursOf(s))) return "這一診已經結束";
  if (s.date > addDays(now.date, BOOK_AHEAD_DAYS)) return `只能預約 ${BOOK_AHEAD_DAYS} 天內的門診`;
  if (activeCount(bookings, s.id) >= s.capacity) return "這一診網路掛號已額滿";
  return null;
}

export function toPublic(sessions: Session[], bookings: Booking[], now = nowTW()): PublicSession[] {
  const last = addDays(now.date, BOOK_AHEAD_DAYS);
  return sessions
    .filter((s) => s.date >= now.date && s.date <= last)
    .sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot) || a.doctor.localeCompare(b.doctor))
    .map((s) => ({
      id: s.id,
      date: s.date,
      slot: s.slot,
      doctor: s.doctor,
      hours: hoursOf(s),
      remaining: Math.max(0, s.capacity - activeCount(bookings, s.id)),
      open: closedReason(s, bookings, now) === null,
    }));
}

/** 下一個看診號碼：取消的號碼不再發出，避免現場叫號混亂 */
export const nextNumber = (bookings: Booking[], sessionId: string) =>
  bookings.filter((b) => b.sessionId === sessionId).reduce((m, b) => Math.max(m, b.number), 0) + 1;

/** 王小明 → 王○明 */
export function maskName(name: string): string {
  const c = [...name];
  if (c.length <= 1) return name;
  if (c.length === 2) return c[0] + "○";
  return c[0] + "○".repeat(c.length - 2) + c[c.length - 1];
}
