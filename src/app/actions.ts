"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPassword, endSession, requireUnit, startSession } from "@/lib/auth";
import { log, newId, update } from "@/lib/store";
import { syncTemplate } from "@/lib/sync";
import { PERIOD_LABEL, addDays, dateLabel, isDate, isPast, normTime, nowTW, parseTimes, seqLabel } from "@/lib/schedule";
import { UNITS, isClinic, isUnitId, type UnitId } from "@/lib/units";
import type { DB, Slot, TemplateSession } from "@/lib/types";

export type Result = { ok: true; message?: string } | { ok: false; error: string };

// ── 登入 ──
const fails = new Map<string, { n: number; until: number }>();

export async function login(_: unknown, form: FormData): Promise<{ error: string } | undefined> {
  const unit = form.get("unit");
  if (!isUnitId(unit)) return { error: "請選擇單位" };
  const f = fails.get(unit) ?? { n: 0, until: 0 };
  if (Date.now() < f.until) return { error: "錯誤太多次，請 5 分鐘後再試" };
  if (!checkPassword(unit, String(form.get("password") ?? ""))) {
    f.n += 1;
    if (f.n >= 5) { f.until = Date.now() + 5 * 60000; f.n = 0; }
    fails.set(unit, f);
    return { error: "密碼不正確" };
  }
  fails.delete(unit);
  await startSession(unit);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

// ── 共用 ──
const slotText = (s: Slot) => `${dateLabel(s.date)} ${PERIOD_LABEL[s.period]} ${s.doctor}（${s.dept}）${seqLabel(s.time)}`;

async function act(need: "ncv" | "clinic" | "any", fn: (db: DB, unit: UnitId) => string | void): Promise<Result> {
  const unit = await requireUnit();
  if (need === "ncv" && unit !== "ncv") return { ok: false, error: "只有臺南醫院可以做這件事" };
  if (need === "clinic" && !isClinic(unit)) return { ok: false, error: "只有診所可以約時段" };
  try {
    const message = await update((db) => fn(db, unit));
    revalidatePath("/", "layout");
    return { ok: true, message: message || undefined };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "儲存失敗，請再試一次" };
  }
}

const activeClaim = (db: DB, slotId: string) => db.claims.find((c) => c.slotId === slotId && c.status === "active");
const findSlot = (db: DB, id: string) => {
  const s = db.slots.find((x) => x.id === id && !x.deleted);
  if (!s) throw new Error("找不到這個時段，請重新整理");
  return s;
};

// ── 診所：約走、取消、已掛號 ──
const claimSchema = z.object({
  slotId: z.string().min(1),
  patient: z.string().trim().min(1, "請輸入病患姓名").max(20, "姓名太長"),
  note: z.string().trim().max(50, "備註最多 50 字").default(""),
});

export async function claimSlot(input: unknown) {
  const p = claimSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message } as Result;
  return act("clinic", (db, unit) => {
    const s = findSlot(db, p.data.slotId);
    if (s.closed) throw new Error(`臺南醫院已關閉這個時段${s.closedReason ? `（${s.closedReason}）` : ""}`);
    if (isPast(s.date, s.period, nowTW())) throw new Error("這一診已經過了");
    const taken = activeClaim(db, s.id);
    if (taken) throw new Error(`這個時段剛被${UNITS[taken.unit].short}約走了（${taken.patient}）`);
    const t = new Date().toISOString();
    db.claims.push({ id: newId(), slotId: s.id, unit: unit as "gng" | "geg", patient: p.data.patient, note: p.data.note, status: "active", createdAt: t, updatedAt: t });
    log(db, unit, "claim", `${p.data.patient}・${slotText(s)}${p.data.note ? `・${p.data.note}` : ""}`);
    return `已約走 ${slotText(s)}`;
  });
}

export async function cancelClaim(claimId: string) {
  return act("any", (db, unit) => {
    const c = db.claims.find((x) => x.id === claimId && x.status === "active");
    if (!c) throw new Error("這筆約診已經取消了");
    if (unit !== "ncv" && unit !== c.unit) throw new Error(`這是${UNITS[c.unit].short}約的，只有他們或臺南醫院能取消`);
    c.status = "cancelled";
    c.updatedAt = new Date().toISOString();
    const s = findSlot(db, c.slotId);
    log(db, unit, "cancel", `取消 ${c.patient}・${slotText(s)}${unit !== c.unit ? `（${UNITS[c.unit].short}約的）` : ""}，時段重新開放`);
  });
}

// ── 臺南醫院：關閉、新增、刪除時段 ──
export async function setClosed(slotIds: string[], closed: boolean, reason = "") {
  const r = z.string().trim().max(30, "原因最多 30 字").safeParse(reason);
  if (!r.success) return { ok: false, error: r.error.issues[0].message } as Result;
  return act("ncv", (db, unit) => {
    const list = slotIds.map((id) => findSlot(db, id)).filter((s) => s.closed !== closed);
    if (!list.length) return;
    for (const s of list) { s.closed = closed; s.closedReason = closed ? r.data : ""; }
    const f = list[0];
    const range = list.length === 1 ? slotText(f) : `${dateLabel(f.date)} ${PERIOD_LABEL[f.period]} ${f.doctor}（${f.dept}）${list.length} 格`;
    const affected = list.map((s) => activeClaim(db, s.id)).filter(Boolean);
    const warn = closed && affected.length ? `，已約的病患：${affected.map((c) => `${c!.patient}（${UNITS[c!.unit].short}）`).join("、")}，請改約` : "";
    log(db, unit, closed ? "close" : "open", `${closed ? "關閉" : "重新開放"} ${range}${closed && r.data ? `・${r.data}` : ""}${warn}`);
  });
}

const addSchema = z.object({
  date: z.string().refine(isDate, "請選擇日期"),
  period: z.enum(["am", "pm"]),
  dept: z.string().trim().min(1, "請輸入科別").max(10),
  doctor: z.string().trim().min(1, "請輸入醫師").max(10),
  time: z.string().optional(),
});

/** 在某一診加開一個時間 */
export async function addSlot(input: unknown) {
  const p = addSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message } as Result;
  return act("ncv", (db, unit) => {
    const v = p.data;
    const time = normTime(v.time ?? "");
    if (!time) throw new Error("請輸入時間，例如 11:00");
    const same = db.slots.find((s) => s.date === v.date && s.period === v.period && s.doctor === v.doctor && s.time === time);
    if (same && !same.deleted) throw new Error(`${time} 已經有這個時段了`);
    let s: Slot;
    if (same) { same.deleted = false; same.closed = false; same.closedReason = ""; s = same; }
    else {
      s = { id: newId(), date: v.date, period: v.period, dept: v.dept, doctor: v.doctor, time, closed: false, closedReason: "", origin: "manual" };
      db.slots.push(s);
    }
    log(db, unit, "add", `加開時段 ${slotText(s)}`);
  });
}

export async function deleteSlot(slotId: string) {
  return act("ncv", (db) => {
    const s = findSlot(db, slotId);
    if (activeClaim(db, s.id)) throw new Error("這個時段已有病患約走，請先取消或改用「關閉」");
    if (s.origin === "template") s.deleted = true;
    else db.slots = db.slots.filter((x) => x.id !== s.id);
  });
}

// ── 臺南醫院：每週固定範本 ──
const templateSchema = z.array(
  z.object({
    id: z.string().optional(),
    weekday: z.coerce.number().int().min(1).max(5),
    period: z.enum(["am", "pm"]),
    dept: z.string().trim().min(1, "每一列都要填科別").max(10),
    doctor: z.string().trim().min(1, "每一列都要填醫師").max(10),
    times: z.union([z.string(), z.array(z.string())]).transform((v, ctx) => {
      const t = parseTimes(Array.isArray(v) ? v.join(",") : v);
      if (!t) { ctx.addIssue({ code: "custom", message: "可約時間請填像「10:00、10:30」這樣的時間" }); return z.NEVER; }
      if (t.length > 20) { ctx.addIssue({ code: "custom", message: "一診最多 20 個時間" }); return z.NEVER; }
      return t;
    }),
  }),
);

export async function saveTemplate(rows: unknown) {
  const p = templateSchema.safeParse(rows);
  if (!p.success) return { ok: false, error: p.error.issues[0].message } as Result;
  const out: TemplateSession[] = p.data.map((r) => ({ id: r.id || newId(), weekday: r.weekday, period: r.period, dept: r.dept, doctor: r.doctor, times: r.times }));
  return act("ncv", (db, unit) => {
    db.template = out.sort((a, b) => a.weekday - b.weekday || a.period.localeCompare(b.period));
    // 從明天起套用新範本，已經約走的時段不受影響
    syncTemplate(db, addDays(nowTW().date, 1));
    log(db, unit, "add", "更新了每週固定門診，明天起的名額已跟著調整");
    return "已儲存範本";
  });
}

