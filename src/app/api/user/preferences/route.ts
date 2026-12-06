import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret, maskApiKey } from "@/lib/crypto";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const preferencesSchema = z.object({
  locale: z.enum(["en", "th"]).optional(),
  geminiApiKey: z.string().trim().max(256).nullable().optional(),
});

function formatUserPreferences(user: {
  id: string;
  name: string;
  email: string;
  locale: string;
  geminiApiKeyEncrypted: string | null;
}) {
  const decrypted = user.geminiApiKeyEncrypted
    ? decryptSecret(user.geminiApiKeyEncrypted)
    : null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    locale: user.locale,
    hasCustomApiKey: Boolean(decrypted),
    apiKeyMasked: decrypted ? maskApiKey(decrypted) : null,
  };
}

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      locale: true,
      geminiApiKeyEncrypted: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json(
    { user: formatUserPreferences(user) },
    { headers: NO_STORE_HEADERS }
  );
}

export async function PATCH(request: Request) {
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

  const parsed = preferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updateData: {
    locale?: string;
    geminiApiKeyEncrypted?: string | null;
  } = {};

  if (parsed.data.locale !== undefined) {
    updateData.locale = parsed.data.locale;
  }

  if (parsed.data.geminiApiKey !== undefined) {
    if (parsed.data.geminiApiKey === null || parsed.data.geminiApiKey === "") {
      updateData.geminiApiKeyEncrypted = null;
    } else {
      updateData.geminiApiKeyEncrypted = encryptSecret(
        parsed.data.geminiApiKey
      );
    }
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      { error: "No fields provided to update" },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        locale: true,
        geminiApiKeyEncrypted: true,
      },
    });

    return NextResponse.json(
      { user: formatUserPreferences(user) },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2025"
    ) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    throw err;
  }
}
