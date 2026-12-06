import { z } from "zod";
import { isValidDateString } from "./date";

export const genderEnum = z.enum(["MALE", "FEMALE"]);
export const activityLevelEnum = z.enum([
  "SEDENTARY",
  "LIGHT",
  "MODERATE",
  "ACTIVE",
  "VERY_ACTIVE",
]);
export const goalTypeEnum = z.enum(["LOSE", "MAINTAIN", "GAIN"]);
export const mealTypeEnum = z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]);
export const logSourceEnum = z.enum(["AI_PHOTO", "AI_TEXT", "MANUAL"]);

export const dateStringSchema = z
  .string()
  .refine(isValidDateString, "Date must be in YYYY-MM-DD format");

/**
 * Parses numbers and non-empty numeric strings while rejecting booleans, null,
 * objects, and blank strings (which `z.coerce.number()` would silently turn into 0 or 1).
 */
function preprocessNumeric(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return Number.NaN;
    return Number(trimmed);
  }
  return Number.NaN;
}

const strictNumber = <T extends z.ZodNumber>(schema: T) =>
  z.preprocess(preprocessNumeric, schema);

export const goalUpsertSchema = z.object({
  gender: genderEnum,
  age: strictNumber(z.number().int().min(12).max(120)),
  heightCm: strictNumber(z.number().min(80).max(260)),
  weightKg: strictNumber(z.number().min(20).max(350)),
  activityLevel: activityLevelEnum,
  goalType: goalTypeEnum,
  targetCalories: strictNumber(z.number().int().min(800).max(10000)).optional(),
  targetProteinG: strictNumber(z.number().int().min(0).max(1000)).optional(),
  targetCarbsG: strictNumber(z.number().int().min(0).max(1500)).optional(),
  targetFatG: strictNumber(z.number().int().min(0).max(500)).optional(),
});

export type GoalUpsertInput = z.infer<typeof goalUpsertSchema>;

export const foodLogItemInputSchema = z.object({
  foodName: z.string().trim().min(1, "Food name is required").max(120),
  servingDescription: z.string().trim().max(120).optional().nullable(),
  calories: strictNumber(z.number().int().min(0).max(10000)),
  proteinG: strictNumber(z.number().min(0).max(1000)),
  carbsG: strictNumber(z.number().min(0).max(1500)),
  fatG: strictNumber(z.number().min(0).max(500)),
});

export const createFoodLogsSchema = z.object({
  loggedDate: dateStringSchema,
  mealType: mealTypeEnum,
  source: logSourceEnum.default("MANUAL"),
  items: z.array(foodLogItemInputSchema).min(1).max(20),
});

export const updateFoodLogSchema = z.object({
  loggedDate: dateStringSchema.optional(),
  mealType: mealTypeEnum.optional(),
  foodName: z.string().trim().min(1).max(120).optional(),
  servingDescription: z.string().trim().max(120).optional().nullable(),
  calories: strictNumber(z.number().int().min(0).max(10000)).optional(),
  proteinG: strictNumber(z.number().min(0).max(1000)).optional(),
  carbsG: strictNumber(z.number().min(0).max(1500)).optional(),
  fatG: strictNumber(z.number().min(0).max(500)).optional(),
});

export type CreateFoodLogsInput = z.infer<typeof createFoodLogsSchema>;
export type UpdateFoodLogInput = z.infer<typeof updateFoodLogSchema>;

export const createFavoriteMealSchema = z.object({
  foodName: z.string().trim().min(1, "Food name is required").max(120),
  servingDescription: z.string().trim().max(120).optional().nullable(),
  calories: strictNumber(z.number().int().min(0).max(10000)),
  proteinG: strictNumber(z.number().min(0).max(1000)),
  carbsG: strictNumber(z.number().min(0).max(1500)),
  fatG: strictNumber(z.number().min(0).max(500)),
  defaultMealType: mealTypeEnum.default("LUNCH"),
});

export const upsertWeightLogSchema = z.object({
  loggedDate: dateStringSchema,
  weightKg: strictNumber(z.number().min(20).max(350)),
  note: z.string().trim().max(200).optional().nullable(),
});
