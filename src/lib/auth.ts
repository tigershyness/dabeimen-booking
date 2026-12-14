import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { UNITS, isUnitId, type UnitId } from "./units";

/**
 * 本機版登入：三個單位各一組密碼（.env.local）。
 * 部署時改成 Supabase 帳號，每位護理師各自登入。
 */
const COOKIE = "ncv_unit";
const DAYS = 30;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("請在 .env.local 設定 SESSION_SECRET（至少 32 字元）");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function checkPassword(unit: UnitId, pw: string): boolean {
  const real = process.env[UNITS[unit].env];
  if (!real || real.length < 8) throw new Error(`請在 .env.local 設定 ${UNITS[unit].env}（至少 8 字元）`);
  return same(sign(pw), sign(real));
}

export async function startSession(unit: UnitId) {
  const v = `${unit}.${Date.now() + DAYS * 86400000}`;
  (await cookies()).set(COOKIE, `${v}.${sign(v)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUnit(): Promise<UnitId | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  const [unit, exp, sig] = raw?.split(".") ?? [];
  if (!isUnitId(unit) || !exp || !sig || !same(sig, sign(`${unit}.${exp}`)) || Number(exp) < Date.now()) return null;
  return unit;
}

export async function requireUnit(): Promise<UnitId> {
  const u = await currentUnit();
  if (!u) redirect("/login");
  return u;
}
