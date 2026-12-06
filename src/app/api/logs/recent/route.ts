import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const logs = await prisma.foodLog.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      foodName: true,
      servingDescription: true,
      calories: true,
      proteinG: true,
      carbsG: true,
      fatG: true,
      mealType: true,
    },
  });

  const seen = new Set<string>();
  const recent: typeof logs = [];
  for (const log of logs) {
    const key = log.foodName.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recent.push(log);
    if (recent.length >= 8) break;
  }

  return NextResponse.json(
    { recent },
    { headers: { "Cache-Control": "no-store" } }
  );
}
