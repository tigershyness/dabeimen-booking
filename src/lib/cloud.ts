import "server-only";
import type { Claim, DB, FeedEvent, Slot } from "./types";

/**
 * 上線版資料庫：Supabase（Postgres）。
 * 設了 SUPABASE_URL 和 SUPABASE_SERVICE_ROLE_KEY 就用這裡；本機沒設就用 data/db.json。
 * 只在伺服器端用 service role key 存取，資料表都開了 RLS、沒有公開權限。
 */
const URL_ = process.env.SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
export const useCloud = !!(URL_ && KEY);
/** 舊版 service_role key 是 JWT，要放 Authorization；新版 sb_secret_ 金鑰只放 apikey */
const AUTH: Record<string, string> = KEY?.startsWith("eyJ") ? { apikey: KEY, Authorization: `Bearer ${KEY}` } : { apikey: KEY ?? "" };

type Meta = Pick<DB, "template" | "syncedTo" | "v">;

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    headers: { ...AUTH, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    // 同一個時段被兩家同時約：資料庫的唯一索引擋下後到的那一家
    if (res.status === 409 && body.includes("ncv_claims_one_active")) throw new Error("這個時段剛被別的診所約走了，請重新整理");
    throw new Error(`資料庫錯誤（${res.status}），請再試一次`);
  }
  return res;
}

async function all<T>(table: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await rest(`${table}?select=data&order=${order}`, { headers: { Range: `${from}-${from + 999}`, "Range-Unit": "items" } });
    const rows = (await res.json()) as { data: T }[];
    out.push(...rows.map((r) => r.data));
    if (rows.length < 1000) return out;
  }
}

export async function cloudLoad(): Promise<DB | null> {
  const [metaRows, slots, claims, events] = await Promise.all([
    rest("ncv_meta?select=data&id=eq.main").then((r) => r.json() as Promise<{ data: Meta }[]>),
    all<Slot>("ncv_slots", "id"),
    all<Claim>("ncv_claims", "id"),
    all<FeedEvent>("ncv_events", "at"),
  ]);
  if (!metaRows.length) return null;
  return { ...metaRows[0].data, slots, claims, events };
}

const rowOf = {
  ncv_slots: (s: Slot) => ({ id: s.id, date: s.date, data: s }),
  ncv_claims: (c: Claim) => ({ id: c.id, slot_id: c.slotId, status: c.status, data: c }),
  ncv_events: (e: FeedEvent) => ({ id: e.id, at: e.at, data: e }),
};

async function sync<T extends { id: string }>(table: keyof typeof rowOf, before: T[], after: T[]) {
  const was = new Map(before.map((x) => [x.id, JSON.stringify(x)]));
  const changed = after.filter((x) => was.get(x.id) !== JSON.stringify(x));
  const now = new Set(after.map((x) => x.id));
  const gone = before.filter((x) => !now.has(x.id)).map((x) => x.id);
  const toRow = rowOf[table] as unknown as (x: T) => object;
  // 先刪後寫：取消再約同一格時，唯一索引才不會誤擋
  for (let i = 0; i < gone.length; i += 200)
    await rest(`${table}?id=in.(${gone.slice(i, i + 200).join(",")})`, { method: "DELETE" });
  for (let i = 0; i < changed.length; i += 500)
    await rest(table, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(changed.slice(i, i + 500).map(toRow)) });
}

/** 只把有變動的資料寫回去 */
export async function cloudSave(before: DB | null, after: DB) {
  const meta: Meta = { template: after.template, syncedTo: after.syncedTo, v: after.v };
  if (!before || JSON.stringify({ t: before.template, s: before.syncedTo, v: before.v }) !== JSON.stringify({ t: meta.template, s: meta.syncedTo, v: meta.v }))
    await rest("ncv_meta", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ id: "main", data: meta }) });
  // 取消的約診先寫，新的約診後寫
  const cancelledFirst = (xs: Claim[]) => [...xs].sort((a, b) => (a.status === b.status ? 0 : a.status === "cancelled" ? -1 : 1));
  await sync("ncv_slots", before?.slots ?? [], after.slots);
  await sync("ncv_claims", before?.claims ?? [], cancelledFirst(after.claims));
  await sync("ncv_events", before?.events ?? [], after.events);
}
