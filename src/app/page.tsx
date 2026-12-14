import { getSessions } from "./actions";
import { BookingApp } from "@/components/BookingApp";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { nowTW } from "@/lib/schedule";

export const dynamic = "force-dynamic";

export default async function Home() {
  const sessions = await getSessions();
  return (
    <>
      <SiteHeader current="book" />
      <main className="page">
        <BookingApp sessions={sessions} today={nowTW().date} />
      </main>
      <SiteFooter />
    </>
  );
}
