import { StylePicker } from "@/components/StylePicker";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUnit } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "登入" };
export const dynamic = "force-dynamic";

export default async function Login() {
  if (await currentUnit()) redirect("/");
  return (
    <main className="login">
      <section className="login-side" aria-hidden>
        <div className="side-in">
          <p className="side-mark">NCV 約診</p>
          <ul className="side-units">
            <li><span>院</span>臺南醫院</li>
            <li><span>北</span>大北門讚診所</li>
            <li><span>東</span>大東門讚診所</li>
          </ul>
        </div>
      </section>
      <section className="login-main">
        <div className="login-card">
          <h1>登入約診看板</h1>
          <LoginForm />
        </div>
        <div className="login-foot"><StylePicker /></div>
      </section>
    </main>
  );
}
