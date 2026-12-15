import Link from "next/link";
import { logout } from "@/app/actions";
import { UNITS, type UnitId } from "@/lib/units";
import { InstallButton } from "./InstallApp";
import { StylePicker } from "./StylePicker";

export function TopBar({ unit, current }: { unit: UnitId; current: "board" | "patients" | "template" }) {
  return (
    <header className="bar">
      <div className="bar-in container">
        <Link href="/" className="wordmark" aria-label="臺南醫院約診看板，回到看板">NCV 約診</Link>
        <span className="unit-chip">{UNITS[unit].name}</span>
        <nav className="nav" aria-label="主選單">
          <Link href="/" aria-current={current === "board" ? "page" : undefined}>看板</Link>
          <Link href="/patients" aria-current={current === "patients" ? "page" : undefined}>已約病患</Link>
          {unit === "ncv" && <Link href="/template" aria-current={current === "template" ? "page" : undefined}>每週固定門診</Link>}
        </nav>
        <StylePicker />
        <InstallButton />
        <form action={logout}><button type="submit" className="link link--quiet">登出</button></form>
      </div>
    </header>
  );
}
