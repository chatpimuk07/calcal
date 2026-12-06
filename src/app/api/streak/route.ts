import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getLocalDateString,
  isValidDateString,
  shiftDateString,
} from "@/lib/date";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const todayParam = searchParams.get("today");
  const today =
    todayParam && isValidDateString(todayParam)
      ? todayParam
      : getLocalDateString();

  const rows = await prisma.foodLog.findMany({
    where: { userId: session.user.id },
    select: { loggedDate: true },
    distinct: ["loggedDate"],
    orderBy: { loggedDate: "asc" },
  });

  const dates = rows.map((r) => r.loggedDate);
  const dateSet = new Set(dates);
  const loggedToday = dateSet.has(today);

  // Current streak: count backwards from today if logged today, else from yesterday
  let currentStreak = 0;
  let cursor = loggedToday ? today : shiftDateString(today, -1);
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateString(cursor, -1);
  }

  // Best streak across all history
  let bestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const d of dates) {
    if (prevDate && shiftDateString(prevDate, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevDate = d;
  }

  return NextResponse.json(
    {
      currentStreak,
      bestStreak,
      totalDaysLogged: dates.length,
      loggedToday,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
