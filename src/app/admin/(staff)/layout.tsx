import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../actions";
import { CLINIC } from "@/lib/clinic";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: "櫃台後台", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <Link href="/admin" className="brand-text">{CLINIC.name}<small>櫃台後台</small></Link>
          <AdminNav />
          <form action={logout}><button className="install-btn">登出</button></form>
        </div>
      </header>
      <main className="page wide">{children}</main>
    </>
  );
}
