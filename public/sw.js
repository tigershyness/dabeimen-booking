// 讓網站可以「加入主畫面」當 App 用。掛號資料一律即時向伺服器拿，不做離線快取，避免看到過期的名額。
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(
    fetch(e.request).catch(
      () => new Response("<meta charset=utf-8><meta name=viewport content='width=device-width'><p style='font:16px sans-serif;padding:2rem'>目前沒有網路，連上網路後再重新整理。</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  );
});
