import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { SCHEDULE_END, SCHEDULE_START, nowTW } from "./schedule";
import { PDF_TEMPLATE, closeHolidays, migrateToCounts, migrateToTimes, syncTemplate } from "./sync";
import type { DB, FeedEvent, TemplateSession } from "./types";
import type { UnitId } from "./units";

/**
 * 本機版資料庫：一個 JSON 檔（data/db.json）。
 * 部署時換成 Supabase，只要改這個檔案。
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

async function load(): Promise<DB> {
  try {
    const db = JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
    const renamed = fixNames(db);
    const migrated = migrateToCounts(db, SCHEDULE_START);
    const timed = migrateToTimes(db, nowTW().date);
    const hol = closeHolidays(db, nowTW().date);
    if (renamed || migrated || timed || hol) await save(db);
    // 範圍延長（例如改成排到後年）時，自動補上新的時段
    if (db.syncedTo !== SCHEDULE_END) { syncTemplate(db, nowTW().date); await save(db); }
    return db;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    const template: TemplateSession[] = PDF_TEMPLATE.map(([weekday, period, dept, doctor, times]) => ({
      id: randomUUID(), weekday, period, dept, doctor, times: [...times],
    }));
    const db: DB = { template, slots: [], claims: [], events: [], v: 4 };
    syncTemplate(db, SCHEDULE_START);
    await save(db);
    return db;
  }
}

async function save(db: DB) {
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
    const out = fn(db);
    await save(db);
    return out;
  });
}

export const newId = () => randomUUID();

export function log(db: DB, unit: UnitId, kind: FeedEvent["kind"], text: string) {
  db.events.push({ id: newId(), at: new Date().toISOString(), unit, kind, text });
  if (db.events.length > 2000) db.events.splice(0, db.events.length - 2000);
}
