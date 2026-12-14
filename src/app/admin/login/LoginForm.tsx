"use client";

import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form className="form" action={action}>
      <label className="field">
        <span>密碼</span>
        <input name="password" type="password" required autoComplete="current-password" autoFocus />
      </label>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn btn-lg" disabled={pending}>{pending ? "登入中…" : "登入"}</button>
    </form>
  );
}
