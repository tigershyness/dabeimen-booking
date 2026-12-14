"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveTemplate } from "@/app/actions";
import { PERIOD_LABEL } from "@/lib/schedule";
import type { Period, TemplateSession } from "@/lib/types";

type Row = Omit<TemplateSession, "id"> & { id?: string };
const WD = ["一", "二", "三", "四", "五"];

export function TemplateEditor({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <section className="card">
      <div className="table-wrap">
        <table className="tbl tpl">
          <thead><tr><th>星期</th><th>時段</th><th>科別</th><th>醫師</th><th>開放名額</th><th aria-label="刪除" /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? `new-${i}`}>
                <td><select value={r.weekday} onChange={(e) => set(i, { weekday: Number(e.target.value) })} aria-label="星期">{WD.map((w, k) => <option key={w} value={k + 1}>星期{w}</option>)}</select></td>
                <td><select value={r.period} onChange={(e) => set(i, { period: e.target.value as Period })} aria-label="時段">{(["am", "pm"] as const).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}</select></td>
                <td><input value={r.dept} onChange={(e) => set(i, { dept: e.target.value })} aria-label="科別" size={6} /></td>
                <td><input value={r.doctor} onChange={(e) => set(i, { doctor: e.target.value })} aria-label="醫師" size={6} /></td>
                <td><input type="number" min={1} max={20} value={r.count} onChange={(e) => set(i, { count: Number(e.target.value) })} aria-label="開放名額" className="count" /> 位</td>
                <td><button className="link danger" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>刪除</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tpl-act">
        <button className="btn btn-ghost" onClick={() => setRows((r) => [...r, { weekday: 1, period: "am", dept: "骨科", doctor: "", count: 1 }])}>＋新增一列</button>
        <button className="btn" disabled={pending} onClick={() => start(async () => {
          const r = await saveTemplate(rows);
          setMsg(r.ok ? { ok: true, text: r.message ?? "已儲存" } : { ok: false, text: r.error });
          if (r.ok) router.refresh();
        })}>{pending ? "儲存中…" : "儲存"}</button>
      </div>
      {msg && <p className={msg.ok ? "ok-msg" : "err"} role="status">{msg.text}</p>}
    </section>
  );
}
