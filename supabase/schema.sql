-- 臺南醫院約診看板：在 Supabase 的 SQL Editor 執行一次
create table if not exists ncv_meta   (id text primary key, data jsonb not null);
create table if not exists ncv_slots  (id text primary key, date text not null, data jsonb not null);
create table if not exists ncv_claims (id text primary key, slot_id text not null, status text not null, data jsonb not null);
create table if not exists ncv_events (id text primary key, at timestamptz not null, data jsonb not null);

-- 同一個時段只能有一筆有效約診：兩家診所同時按，只有先到的成功
create unique index if not exists ncv_claims_one_active on ncv_claims (slot_id) where status = 'active';
create index if not exists ncv_slots_date on ncv_slots (date);
create index if not exists ncv_events_at on ncv_events (at);

-- 開啟 RLS 且不設任何政策：只有伺服器（service role key）能讀寫，瀏覽器拿不到資料
alter table ncv_meta   enable row level security;
alter table ncv_slots  enable row level security;
alter table ncv_claims enable row level security;
alter table ncv_events enable row level security;
