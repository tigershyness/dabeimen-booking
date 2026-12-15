import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { SCHEDULE_END, SCHEDULE_START, nowTW } from "./schedule";
import { PDF_TEMPLATE, closeHolidays, migrateToCounts, migrateToTimes, syncTemplate } from "./sync";
import type { DB, FeedEvent, TemplateSession } from "./types";
import type { UnitId } from "./units";
import { cloudLoad, cloudSave, useCloud } from "./cloud";

/**
 * 資料庫：上線時用 Supabase（見 cloud.ts），本機開發用一個 JSON 檔（data/db.json）。
 */
const FILE = path.join(process.cwd(), "data", "db.json");

/** 同一位醫師的舊寫法 → 正式名稱 */
const RENAME: Record<string, string> = { 沈柏權: "沈栢銓" };
function fixNames(db: DB): boolean {
  let changed = false;
  for (const x of [...db.template, ...db.slots]) {
    const to = RENAME[x.doctor];
    if (to) { x.doctor = to; changed = true; }
  }
  return changed;
}

/** 讀進來之後的整理：舊資料轉換、補齊到 SCHEDULE_END 的時段 */
function prepare(db: DB): boolean {
  const renamed = fixNames(db);
  const migrated = migrateToCounts(db, SCHEDULE_START);
  const timed = migrateToTimes(db, nowTW().date);
  const hol = closeHolidays(db, nowTW().date);
  let synced = false;
  // 範圍延長（例如改成排到後年）時，自動補上新的時段
  if (db.syncedTo !== SCHEDULE_END) { syncTemplate(db, nowTW().date); synced = true; }
  return renamed || migrated || timed || hol || synced;
}

function seed(): DB {
  const template: TemplateSession[] = PDF_TEMPLATE.map(([weekday, period, dept, doctor, times]) => ({
    id: randomUUID(), weekday, period, dept, doctor, times: [...times],
  }));
  const db: DB = { template, slots: [], claims: [], events: [], v: 4 };
  syncTemplate(db, SCHEDULE_START);
  return db;
}

/** 讀資料；回傳 [資料, 存檔用的「原本」快照] */
async function load(): Promise<DB> {
  if (useCloud) {
    const got = await cloudLoad();
    if (!got) { const db = seed(); await cloudSave(null, db); return db; }
    const before = structuredClone(got);
    if (prepare(got)) await cloudSave(before, got);
    return got;
  }
  if (process.env.VERCEL) throw new Error("線上版尚未設定 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY");
  try {
    const db = JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
    if (prepare(db)) await saveFile(db);
    return db;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    const db = seed();
    await saveFile(db);
    return db;
  }
}

async function saveFile(db: DB) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 1));
  await fs.rename(tmp, FILE);
}

// 所有讀寫排隊執行：兩家診所同時約同一格，只有先到的會成功
let queue: Promise<unknown> = Promise.resolve();
function run<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}

export const read = () => run(load);

/** 在同一個排隊裡讀、改、存；fn 丟出錯誤時不會存檔 */
export function update<T>(fn: (db: DB) => T): Promise<T> {
  return run(async () => {
    const db = await load();
    const before = useCloud ? structuredClone(db) : null;
    const out = fn(db);
    if (useCloud) await cloudSave(before, db);
    else await saveFile(db);
    return out;
  });
}

export const newId = () => randomUUID();

export function log(db: DB, unit: UnitId, kind: FeedEvent["kind"], text: string) {
  db.events.push({ id: newId(), at: new Date().toISOString(), unit, kind, text });
  if (db.events.length > 2000) db.events.splice(0, db.events.length - 2000);
}
