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
      <main className="page">
        <h1 className="title">每週固定門診</h1>
        <p className="muted sub">每週一到五固定開放給診所約的醫師與名額，已排到 2027 年底。改了之後，明天起還沒人約的名額會跟著調整；某一天醫師出國，請在看板上按「整診關閉」。</p>
        <TemplateEditor initial={db.template} />
      </main>
    </>
  );
}
