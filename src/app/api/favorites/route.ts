import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createFavoriteMealSchema } from "@/lib/validators";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const favorites = await prisma.favoriteMeal.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return NextResponse.json(
    { favorites },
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

  const parsed = createFavoriteMealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const existing = await prisma.favoriteMeal.findFirst({
    where: {
      userId: session.user.id,
      foodName: { equals: data.foodName, mode: "insensitive" },
    },
  });

  if (existing) {
    const updated = await prisma.favoriteMeal.update({
      where: { id: existing.id },
      data: {
        servingDescription: data.servingDescription || null,
        calories: Math.round(data.calories),
        proteinG: Math.round(data.proteinG * 10) / 10,
        carbsG: Math.round(data.carbsG * 10) / 10,
        fatG: Math.round(data.fatG * 10) / 10,
        defaultMealType: data.defaultMealType,
      },
    });
    return NextResponse.json({ favorite: updated });
  }

  const favorite = await prisma.favoriteMeal.create({
    data: {
      userId: session.user.id,
      foodName: data.foodName,
      servingDescription: data.servingDescription || null,
      calories: Math.round(data.calories),
      proteinG: Math.round(data.proteinG * 10) / 10,
      carbsG: Math.round(data.carbsG * 10) / 10,
      fatG: Math.round(data.fatG * 10) / 10,
      defaultMealType: data.defaultMealType,
    },
  });

  return NextResponse.json({ favorite }, { status: 201 });
}
