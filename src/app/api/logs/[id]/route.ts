import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateFoodLogSchema } from "@/lib/validators";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function isValidLogId(id: string): boolean {
  return id.length > 0 && id.length <= 100;
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidLogId(id)) {
    return NextResponse.json({ error: "Invalid food log ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateFoodLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const updateData = {
    ...(data.loggedDate !== undefined ? { loggedDate: data.loggedDate } : {}),
    ...(data.mealType !== undefined ? { mealType: data.mealType } : {}),
    ...(data.foodName !== undefined ? { foodName: data.foodName } : {}),
    ...(data.servingDescription !== undefined
      ? { servingDescription: data.servingDescription || null }
      : {}),
    ...(data.calories !== undefined
      ? { calories: Math.round(data.calories) }
      : {}),
    ...(data.proteinG !== undefined
      ? { proteinG: Math.round(data.proteinG * 10) / 10 }
      : {}),
    ...(data.carbsG !== undefined
      ? { carbsG: Math.round(data.carbsG * 10) / 10 }
      : {}),
    ...(data.fatG !== undefined
      ? { fatG: Math.round(data.fatG * 10) / 10 }
      : {}),
  };

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      { error: "No fields provided to update" },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.foodLog.update({
      where: { id, userId: session.user.id },
      data: updateData,
    });

    return NextResponse.json({ log: updated });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2025"
    ) {
      return NextResponse.json({ error: "Food log not found" }, { status: 404 });
    }
    throw err;
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isValidLogId(id)) {
    return NextResponse.json({ error: "Invalid food log ID" }, { status: 400 });
  }

  const result = await prisma.foodLog.deleteMany({
    where: { id, userId: session.user.id },
  });

  if (result.count === 0) {
    return NextResponse.json({ error: "Food log not found" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
