"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav() {
  const p = usePathname();
  return (
    <nav className="topnav" aria-label="後台選單">
      <Link href="/admin" aria-current={p === "/admin" ? "page" : undefined}>預約清單</Link>
      <Link href="/admin/schedule" aria-current={p.startsWith("/admin/schedule") ? "page" : undefined}>門診與名額</Link>
      <Link href="/" target="_blank">病人頁面 ↗</Link>
    </nav>
  );
}
