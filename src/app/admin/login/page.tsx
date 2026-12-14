import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "櫃台登入", robots: { index: false } };

export default async function Login() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="page narrow login">
      <section className="card">
        <h1 className="step-title">櫃台後台登入</h1>
        <LoginForm />
      </section>
    </main>
  );
}
