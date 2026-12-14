import Link from "next/link";
import { logout } from "@/app/actions";
import { UNITS, type UnitId } from "@/lib/units";
import { InstallButton } from "./InstallApp";

export function TopBar({ unit, current }: { unit: UnitId; current: "board" | "patients" | "template" }) {
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand-text">臺南醫院約診看板</Link>
        <span className="me-unit" style={{ "--u": UNITS[unit].color } as React.CSSProperties}>{UNITS[unit].name}</span>
        <nav className="topnav" aria-label="主選單">
          <Link href="/" aria-current={current === "board" ? "page" : undefined}>看板</Link>
          <Link href="/patients" aria-current={current === "patients" ? "page" : undefined}>已約病患</Link>
          {unit === "ncv" && <Link href="/template" aria-current={current === "template" ? "page" : undefined}>每週固定門診</Link>}
        </nav>
        <InstallButton />
        <form action={logout}><button className="install-btn">登出</button></form>
      </div>
    </header>
  );
}
