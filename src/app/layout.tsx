import type { Metadata, Viewport } from "next";
import { Noto_Sans_TC, Noto_Serif_TC } from "next/font/google";
import "./globals.css";
import { RegisterSW } from "@/components/InstallApp";

// 全站統一思源黑體（中文為主的介面，不混用英文字體）
const tc = Noto_Sans_TC({ variable: "--font-tc", weight: ["400", "500", "700"], subsets: ["latin"], display: "swap" });
// 「米白摩卡」樣式的標題用明體
const serif = Noto_Serif_TC({ variable: "--font-serif-tc", weight: ["700"], subsets: ["latin"], display: "swap" });
// 在畫面出現前套用上次選的樣式，避免閃一下
const THEME_JS = `var t="mocha";try{t=localStorage.getItem("ncv-theme")||t}catch(e){}document.documentElement.dataset.theme=t`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3100"),
  openGraph: { title: "臺南醫院約診看板", description: "臺南醫院、大北門讚、大東門讚共用的約診時段看板", type: "website", locale: "zh_TW" },
  title: { default: "臺南醫院約診看板", template: "%s · 臺南醫院約診看板" },
  description: "臺南醫院、大北門讚、大東門讚共用的約診名額看板",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "NCV 約診", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#4a4038" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant" className={`${tc.variable} ${serif.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_JS }} /></head>
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
