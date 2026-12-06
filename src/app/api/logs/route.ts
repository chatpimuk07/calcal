import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLocalDateString, isValidDateString } from "@/lib/date";
import { createFoodLogsSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date") ?? getLocalDateString();

  if (!isValidDateString(dateParam)) {
    return NextResponse.json(
      { error: "Invalid date format. Expected YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const logs = await prisma.foodLog.findMany({
    where: {
      userId: session.user.id,
      loggedDate: dateParam,
    },
    orderBy: [{ createdAt: "asc" }],
  });

  const totals = logs.reduce(
    (acc, log) => ({
      calories: acc.calories + log.calories,
      proteinG: Math.round((acc.proteinG + log.proteinG) * 10) / 10,
      carbsG: Math.round((acc.carbsG + log.carbsG) * 10) / 10,
      fatG: Math.round((acc.fatG + log.fatG) * 10) / 10,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );

  return NextResponse.json({ date: dateParam, logs, totals });
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createFoodLogsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { loggedDate, mealType, source, items } = parsed.data;

  const created = await prisma.$transaction(
    items.map((item) =>
      prisma.foodLog.create({
        data: {
          userId: session.user.id,
          loggedDate,
          mealType,
          source,
          foodName: item.foodName,
          servingDescription: item.servingDescription || null,
          calories: Math.round(item.calories),
          proteinG: Math.round(item.proteinG * 10) / 10,
          carbsG: Math.round(item.carbsG * 10) / 10,
          fatG: Math.round(item.fatG * 10) / 10,
        },
      })
    )
  );

  return NextResponse.json({ logs: created }, { status: 201 });
}
