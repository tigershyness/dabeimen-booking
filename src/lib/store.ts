import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomBytes, randomUUID } from "crypto";
import seed from "./seed-sessions.json";
import { DEFAULT_CAPACITY, type Slot } from "./schedule";
import type { Booking, Session } from "./types";

/**
 * 本機版資料庫：一個 JSON 檔（data/db.json）。
 * 部署時換成 Supabase，只要改這個檔案，頁面與動作不用動。
 */
type DB = { sessions: Session[]; bookings: Booking[] };

const FILE = path.join(process.cwd(), "data", "db.json");

async function load(): Promise<DB> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    // 第一次啟動：匯入 ZAN BI 的大北門門診表
    const sessions = (seed as { date: string; slot: Slot; doctor: string; hours: string }[]).map((s) => ({
      id: randomUUID(),
      ...s,
      capacity: DEFAULT_CAPACITY,
    }));
    const db = { sessions, bookings: [] };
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

// 所有讀寫排隊執行，兩個人同時掛號也不會拿到同一個號碼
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
/** 6 碼預約代碼，去掉容易看錯的 0/O、1/I/L */
export function newCode(): string {
  const abc = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  return Array.from(randomBytes(6), (b) => abc[b % abc.length]).join("");
}
