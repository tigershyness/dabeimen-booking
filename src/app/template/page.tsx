import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUnit } from "@/lib/auth";
import { read } from "@/lib/store";
import { TopBar } from "@/components/TopBar";
import { TemplateEditor } from "@/components/TemplateEditor";

export const metadata: Metadata = { title: "每週範本" };
export const dynamic = "force-dynamic";

export default async function Template() {
  const unit = await requireUnit();
  if (unit !== "ncv") redirect("/");
  const db = await read();
  return (
    <>
      <TopBar unit={unit} current="template" />
      <main className="page container">
        <div className="page-head"><div><h1>每週固定門診</h1>
        <p>每週一到五固定開放給診所約的醫師與時間，每個時間一位病患，已排到 2027 年底。時間用頓號或逗號分開。改了之後，明天起還沒人約的時段會跟著調整；某一天醫師出國，請在看板上按「整診關閉」。</p></div></div>
        <TemplateEditor initial={db.template} />
      </main>
    </>
  );
}
