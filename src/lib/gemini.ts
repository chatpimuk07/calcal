import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

// Ordered by generous free-tier throughput + speed; falls back automatically on 429/404.
const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-4-hydrogen",
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const analyzedFoodItemSchema = z.object({
  foodName: z.string().trim().min(1).max(120),
  servingDescription: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((value) => value || "1 serving"),
  calories: z.number().min(0).max(10000),
  proteinG: z.number().min(0).max(1000),
  carbsG: z.number().min(0).max(1500),
  fatG: z.number().min(0).max(500),
});

export const aiFoodAnalysisResponseSchema = z.object({
  items: z.array(analyzedFoodItemSchema).min(1).max(10),
});

export type AnalyzedFoodItem = z.infer<typeof analyzedFoodItemSchema>;

const NUTRITION_JSON_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      description:
        "List of distinct food or beverage items identified in the meal.",
      items: {
        type: "object",
        properties: {
          foodName: {
            type: "string",
            description: "Clear, concise name of the food item.",
          },
          servingDescription: {
            type: "string",
            description:
              "Estimated portion size, e.g. '1 plate (~350g)' or '1 medium bowl'.",
          },
          calories: {
            type: "number",
            description: "Estimated total kilocalories (kcal) as an integer.",
          },
          proteinG: {
            type: "number",
            description: "Estimated protein in grams (1 decimal place).",
          },
          carbsG: {
            type: "number",
            description: "Estimated carbohydrates in grams (1 decimal place).",
          },
          fatG: {
            type: "number",
            description: "Estimated fat in grams (1 decimal place).",
          },
        },
        required: [
          "foodName",
          "servingDescription",
          "calories",
          "proteinG",
          "carbsG",
          "fatG",
        ],
      },
    },
  },
  required: ["items"],
};

function getSystemInstruction(locale: "en" | "th"): string {
  const langRule =
    locale === "th"
      ? "Write foodName and servingDescription in Thai."
      : "Write foodName and servingDescription in English (keep recognizable dish names like Pad Thai or Som Tum natural).";

  return [
    "You are an expert registered dietitian and nutritionist.",
    "Analyze the user's meal photo or text description and estimate realistic calories and macronutrients (protein, carbs, fat).",
    "You are very familiar with Thai, Asian, and Western cuisines and realistic restaurant/home portion sizes.",
    "Split distinct dishes/drinks into separate entries in `items` when appropriate (e.g., fried rice + iced latte = 2 items), or keep a single composed dish as 1 item.",
    "Ensure calories roughly align with macros (4*protein + 4*carbs + 9*fat).",
    langRule,
    "Return ONLY valid JSON matching the requested schema.",
  ].join(" ");
}

function getGeminiClient(userApiKey: string): GoogleGenAI {
  const apiKey = userApiKey.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({ apiKey });
}

function parseAndNormalizeItems(rawText: string | null | undefined): AnalyzedFoodItem[] {
  const cleaned = rawText
    ?.trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  if (!cleaned) {
    throw new Error("EMPTY_AI_RESPONSE");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new Error("INVALID_AI_JSON");
  }

  const validated = aiFoodAnalysisResponseSchema.parse(parsedJson);
  return validated.items.map((item) => ({
    foodName: item.foodName,
    servingDescription: item.servingDescription,
    calories: Math.round(item.calories),
    proteinG: Math.round(item.proteinG * 10) / 10,
    carbsG: Math.round(item.carbsG * 10) / 10,
    fatG: Math.round(item.fatG * 10) / 10,
  }));
}

function isRetryableModelError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const candidate = err as {
    status?: unknown;
    statusCode?: unknown;
    rawResponse?: { status?: unknown };
  };
  const status =
    typeof candidate.status === "number"
      ? candidate.status
      : typeof candidate.statusCode === "number"
        ? candidate.statusCode
        : typeof candidate.rawResponse?.status === "number"
          ? candidate.rawResponse.status
          : undefined;
  return status === 429 || status === 404 || status === 503;
}

async function runWithModelFallback<T>(
  runner: (model: string) => Promise<T>
): Promise<T> {
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return await runner(model);
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

export async function analyzeFoodText(
  text: string,
  locale: "en" | "th" = "en",
  userApiKey: string
): Promise<AnalyzedFoodItem[]> {
  const ai = getGeminiClient(userApiKey);

  const interaction = await runWithModelFallback((model) =>
    ai.interactions.create({
      model,
      store: false,
      system_instruction: getSystemInstruction(locale),
      input: `Estimate the nutrition for this meal: ${text}`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: NUTRITION_JSON_SCHEMA,
      },
    })
  );

  return parseAndNormalizeItems(interaction.output_text);
}

export async function analyzeFoodImage(
  imageBuffer: Buffer,
  mimeType: AllowedImageMimeType,
  note: string | undefined,
  locale: "en" | "th" = "en",
  userApiKey: string
): Promise<AnalyzedFoodItem[]> {
  const ai = getGeminiClient(userApiKey);
  const base64Data = imageBuffer.toString("base64");

  const promptText = note?.trim()
    ? `Analyze the food in this photo and estimate calories and macros. Additional context from user: ${note.trim()}`
    : "Analyze the food in this photo and estimate calories and macros.";

  const interaction = await runWithModelFallback((model) =>
    ai.interactions.create({
      model,
      store: false,
      system_instruction: getSystemInstruction(locale),
      input: [
        {
          type: "user_input",
          content: [
            { type: "text", text: promptText },
            { type: "image", data: base64Data, mime_type: mimeType },
          ],
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: NUTRITION_JSON_SCHEMA,
      },
    })
  );

  return parseAndNormalizeItems(interaction.output_text);
}
