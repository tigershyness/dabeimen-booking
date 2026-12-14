"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** 每隔一段時間重新抓資料；切回這個分頁時也立刻更新 */
export function AutoRefresh({ every = 15000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, every);
    const vis = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [router, every]);
  return null;
}
