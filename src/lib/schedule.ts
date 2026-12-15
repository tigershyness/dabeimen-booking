/** 日期與時間工具。全部以台灣時間計算，不受電腦或伺服器時區影響。 */
import type { Period } from "./types";

export const PERIOD_LABEL: Record<Period, string> = { am: "上午", pm: "下午" };
export const WEEKDAY_SUN0 = "日一二三四五六";

/** 上午診、下午診大約結束的時間：過了就不能再約 */
const PERIOD_END: Record<Period, string> = { am: "12:00", pm: "17:30" };

/** 時段標籤：新資料是時間「10:00」，舊資料是「名額 1」 */
export const seqLabel = (t: string) => (t.includes(":") ? t : `名額 ${t}`);
/** 依時間先後排序 */
export const byTime = (a: string, b: string) => a.padStart(5, "0").localeCompare(b.padStart(5, "0"));
/** "9:30"、"0930" → "09:30"；不是合理時間就回傳 null */
export function normTime(x: string): string | null {
  const m = x.trim().match(/^(\d{1,2}):?(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}
/** 檢查並整理「10:00、10:30」這種時間清單 */
export function parseTimes(s: string): string[] | null {
  const out = s.split(/[\s,，、;；]+/).filter(Boolean).map((x) => normTime(x.replace("：", ":")));
  if (!out.length || out.some((x) => !x)) return null;
  return [...new Set(out as string[])].sort(byTime);
}

/** 這一診是否已經過了（台灣時間） */
export const isPast = (date: string, period: Period, now: { date: string; time: string }) =>
  date < now.date || (date === now.date && now.time >= PERIOD_END[period]);

/** 時段自動產生的範圍：今年整年＋明年整年 */
export const SCHEDULE_START = "2026-01-01";
export const SCHEDULE_END = "2027-12-31";

export const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const utc = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
export const weekdaySun0 = (date: string) => new Date(utc(date)).getUTCDay();

export function addDays(date: string, n: number): string {
  const d = new Date(utc(date) + n * 86400000);
  return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** 該週的星期一 */
export const mondayOf = (date: string) => addDays(date, -((weekdaySun0(date) + 6) % 7));
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s));

/** 台灣時間的現在 */
export function nowTW(at = new Date()): { date: string; time: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** "2026-12-15" → "12/15（二）" */
export const dateLabel = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}（${WEEKDAY_SUN0[weekdaySun0(date)]}）`;

/** ISO 時間 → 台灣時間 "12/15 08:51" */
export function stampTW(iso: string): string {
  const n = nowTW(new Date(iso));
  return `${Number(n.date.slice(5, 7))}/${Number(n.date.slice(8))} ${n.time}`;
}

/** 看板預設顯示的那一週：平日是本週；星期六、日直接顯示下一週 */
export function currentMonday(today: string): string {
  const wd = weekdaySun0(today);
  return mondayOf(wd === 6 ? addDays(today, 2) : wd === 0 ? addDays(today, 1) : today);
}
