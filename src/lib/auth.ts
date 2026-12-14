import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * 櫃台後台登入：本機版只有一組密碼（.env.local 的 ADMIN_PASSWORD）。
 * 部署時改成 Supabase 帳號，每位櫃台人員各自登入。
 */
const COOKIE = "bk_admin";
const DAYS = 7;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("請在 .env.local 設定 SESSION_SECRET（至少 32 字元）");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPassword(pw: string): boolean {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || real.length < 8) throw new Error("請在 .env.local 設定 ADMIN_PASSWORD（至少 8 字元）");
  return same(sign(pw), sign(real));
}

export async function startSession() {
  const exp = String(Date.now() + DAYS * 86400000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  return !!exp && !!sig && same(sig, sign(exp)) && Number(exp) > Date.now();
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
