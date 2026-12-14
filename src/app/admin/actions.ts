"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";
import { newId, update } from "@/lib/store";
import { activeCount } from "@/lib/booking";
import { addDays, DEFAULT_CAPACITY } from "@/lib/schedule";
import type { BookingStatus } from "@/lib/types";

export type AdminResult = { ok: true; message?: string } | { ok: false; error: string };

// 登入失敗太多次就暫停（本機版放在記憶體）
let fails = 0, lockedUntil = 0;

export async function login(_: unknown, form: FormData): Promise<{ error: string } | undefined> {
  if (Date.now() < lockedUntil) return { error: "錯誤太多次，請 5 分鐘後再試" };
  if (!checkPassword(String(form.get("password") ?? ""))) {
    if (++fails >= 5) { lockedUntil = Date.now() + 5 * 60000; fails = 0; }
    return { error: "密碼不正確" };
  }
  fails = 0;
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

function done() {
  revalidatePath("/admin", "layout");
  revalidatePath("/");
}

async function guard<T>(fn: () => Promise<T>): Promise<AdminResult> {
  await requireAdmin();
  try {
    await fn();
    done();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "儲存失敗" };
  }
}

export async function setBookingStatus(id: string, status: BookingStatus) {
  z.enum(["booked", "arrived", "cancelled"]).parse(status);
  return guard(() =>
    update((db) => {
      const b = db.bookings.find((x) => x.id === id);
      if (!b) throw new Error("找不到這筆預約");
      b.status = status;
      b.updatedAt = new Date().toISOString();
    }),
  );
}

const sessionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "請選擇日期"),
  slot: z.enum(["am", "pm"]),
  doctor: z.string().trim().min(1, "請輸入醫師").max(20),
  hours: z.string().trim().max(20).regex(/^$|^\d{1,2}:\d{2}~\d{1,2}:\d{2}$/, "時間格式例如 15:00~17:00"),
  capacity: z.coerce.number().int().min(0, "名額不能是負數").max(200),
});

export async function addSession(input: unknown) {
  const p = sessionSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message } as AdminResult;
  return guard(() =>
    update((db) => {
      const v = p.data;
      if (db.sessions.some((s) => s.date === v.date && s.slot === v.slot && s.doctor === v.doctor)) throw new Error("這一診已經存在");
      db.sessions.push({ id: newId(), ...v });
    }),
  );
}

export async function editSession(id: string, input: unknown) {
  const p = z.object({ capacity: z.coerce.number().int().min(0).max(200), hours: sessionSchema.shape.hours, closed: z.boolean() }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message } as AdminResult;
  return guard(() =>
    update((db) => {
      const s = db.sessions.find((x) => x.id === id);
      if (!s) throw new Error("找不到這一診");
      Object.assign(s, p.data);
    }),
  );
}

export async function deleteSession(id: string) {
  return guard(() =>
    update((db) => {
      if (activeCount(db.bookings, id) > 0) throw new Error("這一診還有病人預約，請先取消預約或改成「暫停網路掛號」");
      db.sessions = db.sessions.filter((s) => s.id !== id);
    }),
  );
}

/** 把某一週（週一開始）的門診，照抄到後面幾週；已經有的診不會重複 */
export async function copyWeek(input: unknown): Promise<AdminResult> {
  const p = z.object({ monday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), weeks: z.coerce.number().int().min(1).max(12) }).safeParse(input);
  if (!p.success) return { ok: false, error: "請選擇要複製的週與週數" };
  await requireAdmin();
  const { monday, weeks } = p.data;
  const added = await update((db) => {
    const src = db.sessions.filter((s) => s.date >= monday && s.date <= addDays(monday, 6));
    if (!src.length) throw new Error("這一週沒有門診可以複製");
    let n = 0;
    for (let w = 1; w <= weeks; w++) {
      for (const s of src) {
        const date = addDays(s.date, 7 * w);
        if (db.sessions.some((x) => x.date === date && x.slot === s.slot && x.doctor === s.doctor)) continue;
        db.sessions.push({ id: newId(), date, slot: s.slot, doctor: s.doctor, hours: s.hours, capacity: s.capacity ?? DEFAULT_CAPACITY });
        n++;
      }
    }
    return n;
  }).catch((e: Error) => e);
  if (added instanceof Error) return { ok: false, error: added.message };
  done();
  return { ok: true, message: `已新增 ${added} 診` };
}
