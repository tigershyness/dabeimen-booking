"use client";

import { useEffect, useState } from "react";

// 樣式切換：存在這台裝置的瀏覽器裡，每個人可以選自己喜歡的
export const STYLES = [
  ["mint", "清新綠"],
  ["mocha", "米白摩卡（最初版配色）"],
  ["blue", "醫院藍"],
  ["mono", "簡約黑白"],
  ["warm", "溫暖橘"],
  ["dark", "深色"],
] as const;

export function StylePicker() {
  const [v, setV] = useState("mint");
  useEffect(() => { setV(document.documentElement.dataset.theme || "mint"); }, []);
  return (
    <select
      className="style-pick"
      aria-label="畫面樣式"
      value={v}
      onChange={(e) => {
        const t = e.target.value;
        setV(t);
        document.documentElement.dataset.theme = t;
        try { localStorage.setItem("ncv-theme", t); } catch {}
      }}
    >
      {STYLES.map(([k, name]) => <option key={k} value={k}>樣式：{name}</option>)}
    </select>
  );
}
