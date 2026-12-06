import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateNutritionTargets } from "@/lib/nutrition";
import { goalUpsertSchema } from "@/lib/validators";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const goal = await prisma.userGoal.findUnique({
    where: { userId: session.user.id },
  });

  return NextResponse.json({ goal });
}

export async function PUT(request: Request) {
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

  const parsed = goalUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const computed = calculateNutritionTargets({
    gender: data.gender,
    age: data.age,
    heightCm: data.heightCm,
    weightKg: data.weightKg,
    activityLevel: data.activityLevel,
    goalType: data.goalType,
  });

  const payload = {
    gender: data.gender,
    age: data.age,
    heightCm: data.heightCm,
    weightKg: data.weightKg,
    activityLevel: data.activityLevel,
    goalType: data.goalType,
    bmr: computed.bmr,
    tdee: computed.tdee,
    targetCalories: data.targetCalories ?? computed.targetCalories,
    targetProteinG: data.targetProteinG ?? computed.targetProteinG,
    targetCarbsG: data.targetCarbsG ?? computed.targetCarbsG,
    targetFatG: data.targetFatG ?? computed.targetFatG,
  };

  const goal = await prisma.userGoal.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      ...payload,
    },
    update: payload,
  });

  return NextResponse.json({ goal });
}
