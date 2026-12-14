# 大北門讚診所 線上掛號（網頁＋App）

病人用網頁或「加入主畫面」的 App 預約掛號，櫃台在後台看預約、報到、排門診名額。

- 技術：Next.js 15（App Router）＋ TypeScript，和 ZAN BI 相同
- 目前是**本機版**：資料存在 `data/db.json`（第一次啟動會匯入 ZAN BI 的大北門 2026 門診表），之後部署時換成 Supabase，只需改 `src/lib/store.ts`

## 啟動

```bash
npm install
npm run dev
```

- 病人頁面：http://localhost:3100
- 查詢／取消：http://localhost:3100/my
- 櫃台後台：http://localhost:3100/admin（密碼在 `.env.local` 的 `ADMIN_PASSWORD`）

想清空所有測試預約、重新匯入門診表：關掉伺服器，刪掉 `data/db.json` 再啟動。

## 掛號規則（可在 `src/lib/schedule.ts` 調整）

| 規則 | 目前設定 |
|---|---|
| 時段 | 早診 08:30~12:00、午晚診 15:00~19:00（個別診可設特別時間） |
| 每診網路名額 | 預設 30，後台可逐診調整或暫停 |
| 可預約範圍 | 今天起 28 天內；當天可掛到該診結束 |
| 看診號碼 | 依預約順序，取消的號碼不再發出 |
| 查詢／取消 | 手機＋出生日期 |

## 部署前待辦

- [ ] `src/lib/clinic.ts` 填入診所正式電話、地址
- [ ] 確認時段時間、名額、可預約天數
- [ ] 資料改存 Supabase（新開一個專案，和 ZAN BI 分開），櫃台改成個人帳號登入
- [ ] Vercel 新增專案並部署（正式商用建議 Pro 方案）
- [ ] 個資告知與同意文字請診所確認
