import { requireUnit } from "@/lib/auth";
import { read } from "@/lib/store";
import { buildWeek } from "@/lib/board";
import { currentMonday, isDate, mondayOf, nowTW } from "@/lib/schedule";
import { TopBar } from "@/components/TopBar";
import { Board } from "@/components/Board";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const unit = await requireUnit();
  const now = nowTW();
  const w = (await searchParams).w;
  const monday = isDate(w) ? mondayOf(w) : currentMonday(now.date);
  const db = await read();
  const { days } = buildWeek(db, monday);
  return (
    <>
      <TopBar unit={unit} current="board" />
      <Board unit={unit} monday={monday} now={now} days={days} />
    </>
  );
}
