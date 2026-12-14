import { z } from "zod";

export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .refine((s) => /^09\d{8}$/.test(s), "請輸入 09 開頭的 10 碼手機號碼");

export const birthdaySchema = z
  .string()
  .refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)), "請選擇出生日期")
  .refine((s) => s >= "1900-01-01" && s <= new Date().toISOString().slice(0, 10), "出生日期不正確");

export const bookingSchema = z.object({
  sessionId: z.string().uuid("請重新選擇時段"),
  name: z.string().trim().min(1, "請輸入姓名").max(30, "姓名太長"),
  phone: phoneSchema,
  birthday: birthdaySchema,
  visitType: z.enum(["first", "return"], { message: "請選擇初診或複診" }),
  note: z.string().trim().max(200, "備註最多 200 字").default(""),
});
