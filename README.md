# 臺南醫院約診看板

臺南醫院（NCV）、大北門讚診所、大東門讚診所三方共用。

- **臺南醫院護理師**：在「每週固定門診」維護醫師與可約時間；醫師出國時在看板上「整診關閉」或關閉單一時間，也可以加開或刪除時間。
- **兩家診所護理師**：在看板上點時間「約這個時段」，填病患姓名與備註；可以取消自己診所約的。
- 三方都看得到每個時段被哪家診所、哪位病患約走；「已約病患」頁依日期列出所有病患。看板每 10 秒自動更新。
- 每個人可以在右上角選自己喜歡的畫面樣式（存在瀏覽器）。

時段依每週範本自動產生到 **2027 年底**（`src/lib/schedule.ts` 的 `SCHEDULE_END`）。國定假日（`src/lib/holidays.ts`）自動停診，醫院可以再開放。

## 本機開發

```bash
npm install
npm run dev
```

打開 http://localhost:3100 。密碼等設定在 `.env.local`（格式見 `.env.local.example`）。
本機資料存在 `data/db.json`；刪掉它再重新整理就回到初始狀態。

## 上線部署（Vercel + Supabase）

1. **Supabase**：建立新專案（區域選 Tokyo），到 SQL Editor 貼上 `supabase/schema.sql` 執行。
   記下 Project Settings → API 裡的 Project URL 與 `service_role` key。
2. **GitHub**：建立私人儲存庫，把這個專案推上去。
3. **Vercel**：Add New → Project → 匯入該儲存庫，Environment Variables 填：
   `NCV_PASSWORD`、`GNG_PASSWORD`、`GEG_PASSWORD`、`SESSION_SECRET`（32 字元以上亂碼）、
   `SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY`，然後 Deploy。
4. 第一次打開網站時會自動建立每週範本與到 2027 年底的時段。

之後每次 `git push`，Vercel 會自動重新部署。
