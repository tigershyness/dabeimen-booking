import type { Metadata } from "next";
import { MyBookings } from "@/components/MyBookings";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "查詢／取消預約" };

export default function MyPage() {
  return (
    <>
      <SiteHeader current="my" />
      <main className="page narrow">
        <MyBookings />
      </main>
      <SiteFooter />
    </>
  );
}
