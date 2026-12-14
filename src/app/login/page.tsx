import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUnit } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "登入" };
export const dynamic = "force-dynamic";

export default async function Login() {
  if (await currentUnit()) redirect("/");
  return (
    <main className="page narrow login">
      <section className="card">
        <h1 className="title">臺南醫院約診看板</h1>
        <LoginForm />
      </section>
    </main>
  );
}
