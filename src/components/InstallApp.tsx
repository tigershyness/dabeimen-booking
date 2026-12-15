"use client";

import { useEffect, useState } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

/** 「安裝 App」按鈕：Android／電腦 Chrome 直接安裝；iPhone 顯示加入主畫面的步驟 */
export function InstallButton() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const on = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    const done = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", on); window.removeEventListener("appinstalled", done); };
  }, []);

  if (installed || (!evt && !ios)) return null;
  return (
    <>
      <button
        type="button"
        className="link link--quiet"
        onClick={async () => {
          if (evt) { await evt.prompt(); setEvt(null); } else setHelp(true);
        }}
      >
        安裝 App
      </button>
      {help && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="加入主畫面" onClick={() => setHelp(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>加入 iPhone 主畫面</h2>
            <ol>
              <li>用 Safari 開啟這個網頁</li>
              <li>點畫面下方的「分享」按鈕</li>
              <li>選「加入主畫面」，再點「加入」</li>
            </ol>
            <button type="button" className="btn btn--primary" onClick={() => setHelp(false)}>知道了</button>
          </div>
        </div>
      )}
    </>
  );
}
