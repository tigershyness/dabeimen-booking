import type { Metadata, Viewport } from "next";
import { Cinzel, Noto_Sans_TC, Noto_Serif_TC } from "next/font/google";
import "./globals.css";
import { CLINIC } from "@/lib/clinic";
import { RegisterSW } from "@/components/InstallApp";

const cinzel = Cinzel({ variable: "--font-cinzel", weight: ["500", "600"], subsets: ["latin"], display: "swap" });
const sans = Noto_Sans_TC({ variable: "--font-sans", weight: ["400", "500", "700"], subsets: ["latin"], display: "swap" });
const serif = Noto_Serif_TC({ variable: "--font-serif", weight: ["600", "700"], subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: `${CLINIC.name} 線上掛號`, template: `%s · ${CLINIC.name}` },
  description: `${CLINIC.name}門診線上預約掛號：選日期、選醫師，馬上拿到看診號碼。`,
  appleWebApp: { capable: true, title: CLINIC.appName, statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#a9866f" },
    { media: "(prefers-color-scheme: dark)", color: "#4a3a30" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant" className={`${cinzel.variable} ${sans.variable} ${serif.variable}`}>
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
