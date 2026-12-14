"use client";

import { useTransition } from "react";
import { setBookingStatus } from "../actions";
import { STATUS_LABEL, VISIT_LABEL, type Booking, type BookingStatus } from "@/lib/types";

export function BookingRow({ b }: { b: Booking }) {
  const [pending, start] = useTransition();
  const set = (s: BookingStatus) => start(async () => { const r = await setBookingStatus(b.id, s); if (!r.ok) alert(r.error); });
  return (
    <tr className={b.status}>
      <td className="num">{b.number}</td>
      <td>{b.name}</td>
      <td className="num"><a href={`tel:${b.phone}`}>{b.phone}</a></td>
      <td className="num">{b.birthday}</td>
      <td>{VISIT_LABEL[b.visitType]}</td>
      <td className="note">{b.note}</td>
      <td><span className={`pill ${b.status}`}>{STATUS_LABEL[b.status]}</span></td>
      <td className="acts">
        {b.status === "booked" && <button className="btn btn-sm" disabled={pending} onClick={() => set("arrived")}>報到</button>}
        {b.status === "booked" && <button className="btn btn-sm btn-ghost" disabled={pending} onClick={() => confirm(`取消 ${b.number} 號 ${b.name} 的預約？`) && set("cancelled")}>取消</button>}
        {b.status !== "booked" && <button className="btn btn-sm btn-ghost" disabled={pending} onClick={() => set("booked")}>復原</button>}
      </td>
    </tr>
  );
}
