/** 門診時段與日期工具。全部以台灣時間計算，不受電腦或伺服器時區影響。 */
export type Slot = "am" | "pm";
export const SLOTS: Slot[] = ["am", "pm"];
export const SLOT_LABEL: Record<Slot, string> = { am: "早診", pm: "午晚診" };
/** 沒有特別註明時間的診，就用這個時間（與 ZAN BI 門診表相同） */
export const DEFAULT_HOURS: Record<Slot, string> = { am: "08:30~12:00", pm: "15:00~19:00" };
export const DEFAULT_CAPACITY = 30;
/** 病人最多可以預約幾天後的門診 */
export const BOOK_AHEAD_DAYS = 28;
export const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
export const WEEKDAY_SUN0 = "日一二三四五六";

export const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

const utc = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
export const weekdaySun0 = (date: string) => new Date(utc(date)).getUTCDay();
export const weekdayMon0 = (date: string) => (weekdaySun0(date) + 6) % 7;

export function addDays(date: string, n: number): string {
  const d = new Date(utc(date) + n * 86400000);
  return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** 台灣時間的現在：{ date: "2026-12-14", minutes: 從午夜算起的分鐘數 } */
export function nowTW(at = new Date()): { date: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export const hoursOf = (s: { slot: Slot; hours: string }) => s.hours || DEFAULT_HOURS[s.slot];

/** "08:30~12:00" → 結束時間的分鐘數（720） */
export function endMinutes(hours: string): number {
  const m = hours.match(/~\s*(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 24 * 60;
}

/** 月曆格：每列一週（一～日），不屬於該月的格子為 null */
export function monthWeeks(month: string): (string | null)[][] {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(weekdayMon0(ymd(y, m, 1))).fill(null);
  for (let d = 1; d <= days; d++) cells.push(ymd(y, m, d));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export const shiftMonth = (month: string, n: number) => {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1 + n;
  return `${y + Math.floor(m / 12)}-${String(((m % 12) + 12) % 12 + 1).padStart(2, "0")}`;
};

/** "2026-12-15" → "12/15（二）" */
export const dateLabel = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}（${WEEKDAY_SUN0[weekdaySun0(date)]}）`;
