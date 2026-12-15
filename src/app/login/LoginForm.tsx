"use client";

import { useActionState, useRef, useState } from "react";
import { login } from "../actions";
import { UNITS, UNIT_IDS, type UnitId } from "@/lib/units";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const [unit, setUnit] = useState<UnitId | "">("");
  const [show, setShow] = useState(false);
  const pw = useRef<HTMLInputElement>(null);
  return (
    <form className="form" action={action}>
      <fieldset className="units">
        <legend>選擇單位</legend>
        {UNIT_IDS.map((u) => (
          <label key={u} className={`unit-key${unit === u ? " is-on" : ""}`}>
            <input type="radio" name="unit" value={u} required checked={unit === u} onChange={() => { setUnit(u); pw.current?.focus(); }} />
            <span className="u-ico" data-unit={u} aria-hidden>{ICON[u]}</span>
            <span className="u-name">{UNITS[u].name}<small>{u === "ncv" ? "開放與管理時段" : "幫病患約時段"}</small></span>
            <span className="tick" aria-hidden><Tick /></span>
          </label>
        ))}
      </fieldset>
      <label className="field">
        <span>密碼</span>
        <span className="pw">
          <input ref={pw} name="password" type={show ? "text" : "password"} required autoComplete="current-password" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "隱藏密碼" : "顯示密碼"} aria-pressed={show} title={show ? "隱藏密碼" : "顯示密碼"}>
            {show ? <EyeOff /> : <Eye />}
          </button>
        </span>
      </label>
      {state?.error && <p className="note note--err" role="alert">{state.error}</p>}
      <button type="submit" className="btn btn--primary btn--lg" disabled={pending}>{pending ? "登入中…" : "登入"}</button>
    </form>
  );
}

const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
);
const Eye = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
  </svg>
);
const EyeOff = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M10.6 5.1A10.5 10.5 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /><path d="m2 2 20 20" />
  </svg>
);

const ICON = { ncv: "院", gng: "北", geg: "東" } as const;
