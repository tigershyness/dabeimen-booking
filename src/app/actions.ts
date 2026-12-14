"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { read, update, newCode, newId } from "@/lib/store";
import { closedReason, maskName, nextNumber, toPublic } from "@/lib/booking";
import { birthdaySchema, bookingSchema, phoneSchema } from "@/lib/validate";
import { hoursOf, nowTW } from "@/lib/schedule";
import type { Booking, PublicSession } from "@/lib/types";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "資料不正確";

export async function getSessions(): Promise<PublicSession[]> {
  const db = await read();
  return toPublic(db.sessions, db.bookings);
}

export type Confirmation = { code: string; number: number; date: string; slot: Booking["slot"]; doctor: string; hours: string; name: string };

export async function createBooking(input: unknown): Promise<Result<Confirmation>> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const v = parsed.data;
  try {
    const out = await update((db) => {
      const s = db.sessions.find((x) => x.id === v.sessionId);
      if (!s) throw new Error("找不到這個時段，請重新選擇");
      const why = closedReason(s, db.bookings);
      if (why) throw new Error(why);
      const dup = db.bookings.find((b) => b.sessionId === s.id && b.phone === v.phone && b.name === v.name && b.status !== "cancelled");
      if (dup) throw new Error(`您已經預約這一診了（${dup.number} 號），不用重複預約`);
      const now = new Date().toISOString();
      const b: Booking = {
        ...v,
        id: newId(),
        code: newCode(),
        sessionId: s.id,
        date: s.date,
        slot: s.slot,
        doctor: s.doctor,
        number: nextNumber(db.bookings, s.id),
        status: "booked",
        createdAt: now,
        updatedAt: now,
      };
      db.bookings.push(b);
      return { code: b.code, number: b.number, date: b.date, slot: b.slot, doctor: b.doctor, hours: hoursOf(s), name: b.name };
    });
    revalidatePath("/");
    revalidatePath("/admin");
    return { ok: true, data: out };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "預約失敗，請稍後再試" };
  }
}

export type MyBooking = { code: string; number: number; date: string; slot: Booking["slot"]; doctor: string; hours: string; name: string; status: Booking["status"]; cancellable: boolean };

const lookupSchema = z.object({ phone: phoneSchema, birthday: birthdaySchema });

/** 用手機＋生日查自己的預約（今天以後的） */
export async function findMyBookings(input: unknown): Promise<Result<MyBooking[]>> {
  const parsed = lookupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { phone, birthday } = parsed.data;
  const db = await read();
  const today = nowTW().date;
  const list = db.bookings
    .filter((b) => b.phone === phone && b.birthday === birthday && b.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot))
    .map((b) => {
      const s = db.sessions.find((x) => x.id === b.sessionId);
      return {
        code: b.code,
        number: b.number,
        date: b.date,
        slot: b.slot,
        doctor: b.doctor,
        hours: s ? hoursOf(s) : "",
        name: maskName(b.name),
        status: b.status,
        cancellable: b.status === "booked" && !!s && closedReason({ ...s, capacity: Infinity, closed: false }, db.bookings) === null,
      };
    });
  return { ok: true, data: list };
}

export async function cancelMyBooking(input: unknown): Promise<Result<null>> {
  const parsed = lookupSchema.extend({ code: z.string().min(1) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const { phone, birthday, code } = parsed.data;
  try {
    await update((db) => {
      const b = db.bookings.find((x) => x.code === code && x.phone === phone && x.birthday === birthday);
      if (!b) throw new Error("找不到這筆預約");
      if (b.status !== "booked") throw new Error("這筆預約已經不能取消");
      const s = db.sessions.find((x) => x.id === b.sessionId);
      if (s && closedReason({ ...s, capacity: Infinity, closed: false }, db.bookings) === "這一診已經結束") throw new Error("這一診已經結束");
      b.status = "cancelled";
      b.updatedAt = new Date().toISOString();
    });
    revalidatePath("/");
    revalidatePath("/admin");
    return { ok: true, data: null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "取消失敗，請稍後再試" };
  }
}
