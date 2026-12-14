import Image from "next/image";
import Link from "next/link";
import { CLINIC } from "@/lib/clinic";
import { InstallButton } from "./InstallApp";

export function SiteHeader({ current }: { current: "book" | "my" }) {
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand" aria-label={`${CLINIC.name} 線上掛號`}>
          <Image src="/brand/logo-horizontal.png" alt={CLINIC.name} width={584} height={71} priority />
        </Link>
        <nav className="topnav" aria-label="主選單">
          <Link href="/" aria-current={current === "book" ? "page" : undefined}>線上掛號</Link>
          <Link href="/my" aria-current={current === "my" ? "page" : undefined}>查詢／取消</Link>
        </nav>
        <InstallButton />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="foot">
      <p>{CLINIC.name}　{CLINIC.english}</p>
      <p>網路掛號額滿或需要協助，請來電 <a href={`tel:${CLINIC.phone.replace(/-/g, "")}`}>{CLINIC.phone}</a></p>
    </footer>
  );
}
