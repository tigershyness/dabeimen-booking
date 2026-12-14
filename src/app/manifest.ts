import type { MetadataRoute } from "next";
import { CLINIC } from "@/lib/clinic";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${CLINIC.name} 線上掛號`,
    short_name: CLINIC.appName,
    description: "門診線上預約掛號",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf9f6",
    theme_color: "#a9866f",
    lang: "zh-Hant",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
