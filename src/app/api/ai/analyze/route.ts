import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  analyzeFoodImage,
  analyzeFoodText,
  type AllowedImageMimeType,
} from "@/lib/gemini";

export const maxDuration = 60;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_NOTE_LENGTH = 500;

const textRequestSchema = z.object({
  text: z.string().trim().min(2, "Please describe your meal").max(500),
  locale: z.enum(["en", "th"]).optional().default("en"),
});

function isAllowedMimeType(value: string): value is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

/**
 * Verifies the uploaded buffer starts with the magic bytes of an allowed image format
 * so non-image files with spoofed MIME types are rejected before calling Gemini.
 */
function hasValidImageMagicBytes(
  buffer: Buffer,
  mimeType: AllowedImageMimeType
): boolean {
  if (buffer.length < 12) return false;

  switch (mimeType) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "image/heic":
    case "image/heif":
      return buffer.subarray(4, 8).toString("ascii") === "ftyp";
    default:
      return false;
  }
}

function getHttpStatusFromError(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const candidate = err as {
    status?: unknown;
    statusCode?: unknown;
    rawResponse?: { status?: unknown };
  };
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  if (typeof candidate.rawResponse?.status === "number") {
    return candidate.rawResponse.status;
  }
  return undefined;
}

function getSafeErrorDetail(err: unknown): string | null {
  if (typeof err !== "object" || err === null) return null;
  const candidate = err as {
    message?: unknown;
    error?: { message?: unknown; code?: unknown };
  };
  const raw =
    typeof candidate.error?.message === "string"
      ? candidate.error.message
      : typeof candidate.message === "string"
        ? candidate.message
        : null;
  if (!raw) return null;
  // Never echo potential secrets or very long stack traces
  const sanitized = raw.replace(/(AIza|AQ\.)[A-Za-z0-9._-]+/g, "[REDACTED]");
  return sanitized.slice(0, 180);
}

function handleAiError(err: unknown) {
  if (err instanceof Error && err.message === "GEMINI_API_KEY_MISSING") {
    return NextResponse.json(
      {
        code: "USER_API_KEY_REQUIRED",
        error: "Please add your Gemini API key in Settings to use AI analysis.",
      },
      { status: 400 }
    );
  }

  const status = getHttpStatusFromError(err);
  const detail = getSafeErrorDetail(err);
  // Log only safe fields — never dump raw SDK error objects that may contain headers/keys.
  console.error("[/api/ai/analyze] error:", {
    status,
    name: err instanceof Error ? err.name : "UnknownError",
    message: detail ?? String(err),
  });

  if (status === 401 || status === 403) {
    return NextResponse.json(
      {
        code: "INVALID_API_KEY",
        error:
          "Your Gemini API key was rejected (401/403). Please check or update your key in Settings.",
      },
      { status: 400 }
    );
  }

  if (status === 429) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        error: "Gemini API rate limit reached. Please wait a moment and try again.",
      },
      { status: 429 }
    );
  }

  return NextResponse.json(
    {
      error: detail
        ? `AI analysis failed${status ? ` (${status})` : ""}: ${detail}`
        : "Failed to analyze food with AI. Please check your API key and try again.",
    },
    { status: 502 }
  );
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { geminiApiKeyEncrypted: true },
  });
  const userApiKey = userRecord?.geminiApiKeyEncrypted
    ? decryptSecret(userRecord.geminiApiKeyEncrypted)
    : null;

  if (!userApiKey) {
    return NextResponse.json(
      {
        code: "USER_API_KEY_REQUIRED",
        error: "Please add your Gemini API key in Settings to use AI analysis.",
      },
      { status: 400 }
    );
  }

  const contentType = request.headers.get("content-type") ?? "";

  // 1) Photo analysis via multipart/form-data (image is never persisted)
  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid multipart form data" },
        { status: 400 }
      );
    }

    const file = formData.get("image");
    const note = formData.get("note");
    const localeRaw = formData.get("locale");
    const locale = localeRaw === "th" ? "th" : "en";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Image file is required in 'image' field" },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 5 MB" },
        { status: 400 }
      );
    }

    const normalizedMime = file.type.toLowerCase();
    if (!isAllowedMimeType(normalizedMime)) {
      return NextResponse.json(
        {
          error: `Unsupported image type '${file.type}'. Allowed: JPEG, PNG, WebP, HEIC.`,
        },
        { status: 400 }
      );
    }

    let trimmedNote: string | undefined;
    if (typeof note === "string") {
      const candidate = note.trim();
      if (candidate.length > MAX_NOTE_LENGTH) {
        return NextResponse.json(
          { error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer.` },
          { status: 400 }
        );
      }
      trimmedNote = candidate || undefined;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: "Image must be between 1 byte and 5 MB" },
          { status: 400 }
        );
      }

      if (!hasValidImageMagicBytes(buffer, normalizedMime)) {
        return NextResponse.json(
          { error: "Uploaded file is not a valid image." },
          { status: 400 }
        );
      }

      const items = await analyzeFoodImage(
        buffer,
        normalizedMime,
        trimmedNote,
        locale,
        userApiKey
      );

      return NextResponse.json({ source: "AI_PHOTO", items });
    } catch (err) {
      return handleAiError(err);
    }
  }

  // 2) Natural language text analysis via JSON
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = textRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const items = await analyzeFoodText(
      parsed.data.text,
      parsed.data.locale,
      userApiKey
    );
    return NextResponse.json({ source: "AI_TEXT", items });
  } catch (err) {
    return handleAiError(err);
  }
}
