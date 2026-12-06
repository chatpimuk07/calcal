import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getDateRangeStrings,
  getLocalDateString,
  isValidDateString,
} from "@/lib/date";

const RANGE_TO_DAYS: Record<string, number> = {
  "7d": 7,
  "14d": 14,
  "30d": 30,
};

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rangeParam = searchParams.get("range") ?? "7d";
  const daysCount = RANGE_TO_DAYS[rangeParam] ?? 7;
  const endDateParam = searchParams.get("endDate");
  const endDate =
    endDateParam && isValidDateString(endDateParam)
      ? endDateParam
      : getLocalDateString();

  const dateStrings = getDateRangeStrings(endDate, daysCount);
  const startDate = dateStrings[0];

  const [logs, goal] = await Promise.all([
    prisma.foodLog.findMany({
      where: {
        userId: session.user.id,
        loggedDate: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        loggedDate: true,
        calories: true,
        proteinG: true,
        carbsG: true,
        fatG: true,
      },
    }),
    prisma.userGoal.findUnique({
      where: { userId: session.user.id },
      select: {
        targetCalories: true,
        targetProteinG: true,
        targetCarbsG: true,
        targetFatG: true,
      },
    }),
  ]);

  const byDate = new Map<
    string,
    { calories: number; proteinG: number; carbsG: number; fatG: number }
  >();

  for (const log of logs) {
    const prev = byDate.get(log.loggedDate) ?? {
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    };
    byDate.set(log.loggedDate, {
      calories: prev.calories + log.calories,
      proteinG: Math.round((prev.proteinG + log.proteinG) * 10) / 10,
      carbsG: Math.round((prev.carbsG + log.carbsG) * 10) / 10,
      fatG: Math.round((prev.fatG + log.fatG) * 10) / 10,
    });
  }

  const days = dateStrings.map((date) => {
    const entry = byDate.get(date) ?? {
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    };
    return {
      date,
      label: date.slice(5), // MM-DD
      ...entry,
    };
  });

  const loggedDates = new Set(logs.map((log) => log.loggedDate));
  const activeDays = days.filter((d) => loggedDates.has(d.date));
  const daysLogged = activeDays.length;
  const divisor = Math.max(daysLogged, 1);

  const totalCalories = activeDays.reduce((s, d) => s + d.calories, 0);
  const totalProtein = activeDays.reduce((s, d) => s + d.proteinG, 0);
  const totalCarbs = activeDays.reduce((s, d) => s + d.carbsG, 0);
  const totalFat = activeDays.reduce((s, d) => s + d.fatG, 0);

  return NextResponse.json({
    range: `${daysCount}d`,
    targetCalories: goal?.targetCalories ?? 2000,
    targetProteinG: goal?.targetProteinG ?? 150,
    targetCarbsG: goal?.targetCarbsG ?? 200,
    targetFatG: goal?.targetFatG ?? 67,
    days,
    summary: {
      daysLogged,
      totalDays: daysCount,
      avgCalories: daysLogged > 0 ? Math.round(totalCalories / divisor) : 0,
      avgProteinG:
        daysLogged > 0 ? Math.round((totalProtein / divisor) * 10) / 10 : 0,
      avgCarbsG:
        daysLogged > 0 ? Math.round((totalCarbs / divisor) * 10) / 10 : 0,
      avgFatG: daysLogged > 0 ? Math.round((totalFat / divisor) * 10) / 10 : 0,
    },
  });
}
