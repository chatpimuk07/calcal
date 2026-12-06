import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getLocalDateString,
  isValidDateString,
  shiftDateString,
} from "@/lib/date";
import { upsertWeightLogSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") ?? "30d";
  const endDateParam = searchParams.get("endDate");
  const endDate =
    endDateParam && isValidDateString(endDateParam)
      ? endDateParam
      : getLocalDateString();

  let startDate: string | undefined;
  if (range === "30d") startDate = shiftDateString(endDate, -29);
  else if (range === "90d") startDate = shiftDateString(endDate, -89);

  const logs = await prisma.weightLog.findMany({
    where: {
      userId: session.user.id,
      ...(startDate ? { loggedDate: { gte: startDate, lte: endDate } } : {}),
    },
    orderBy: { loggedDate: "asc" },
  });

  const latestWeightKg = logs.length > 0 ? logs[logs.length - 1].weightKg : null;
  const startWeightKg = logs.length > 0 ? logs[0].weightKg : null;
  const deltaKg =
    latestWeightKg !== null && startWeightKg !== null
      ? Math.round((latestWeightKg - startWeightKg) * 10) / 10
      : null;

  return NextResponse.json(
    {
      logs: logs.map((l) => ({
        ...l,
        label: l.loggedDate.slice(5),
      })),
      summary: {
        latestWeightKg,
        startWeightKg,
        deltaKg,
        count: logs.length,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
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

  const parsed = upsertWeightLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { loggedDate, weightKg, note } = parsed.data;
  const roundedWeight = Math.round(weightKg * 10) / 10;

  const log = await prisma.weightLog.upsert({
    where: {
      userId_loggedDate: {
        userId: session.user.id,
        loggedDate,
      },
    },
    create: {
      userId: session.user.id,
      loggedDate,
      weightKg: roundedWeight,
      note: note || null,
    },
    update: {
      weightKg: roundedWeight,
      note: note || null,
    },
  });

  return NextResponse.json({ log }, { status: 201 });
}
