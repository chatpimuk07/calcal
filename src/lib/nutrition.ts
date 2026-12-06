import type { ActivityLevel, Gender, GoalType } from "@prisma/client";

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
};

export const GOAL_CALORIE_OFFSET: Record<GoalType, number> = {
  LOSE: -500,
  MAINTAIN: 0,
  GAIN: 300,
};

const MIN_SAFE_CALORIES = 1200;

export interface BodyMetricsInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
}

export interface CalculatedTargets {
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
}

/**
 * Calculates BMR using the Mifflin-St Jeor equation,
 * TDEE using standard activity multipliers,
 * and recommended daily calorie & macro targets (30% P / 40% C / 30% F).
 */
export function calculateNutritionTargets(
  input: BodyMetricsInput
): CalculatedTargets {
  const genderOffset = input.gender === "MALE" ? 5 : -161;
  const rawBmr = Math.max(
    0,
    10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age + genderOffset
  );
  const bmr = Math.round(rawBmr);
  const tdee = Math.round(rawBmr * ACTIVITY_MULTIPLIERS[input.activityLevel]);

  const targetCalories = Math.max(
    MIN_SAFE_CALORIES,
    Math.round(tdee + GOAL_CALORIE_OFFSET[input.goalType])
  );

  // Macro ratio: 30% Protein (4 kcal/g), 40% Carbs (4 kcal/g), 30% Fat (9 kcal/g)
  const targetProteinG = Math.round((targetCalories * 0.3) / 4);
  const targetCarbsG = Math.round((targetCalories * 0.4) / 4);
  const targetFatG = Math.round((targetCalories * 0.3) / 9);

  return {
    bmr,
    tdee,
    targetCalories,
    targetProteinG,
    targetCarbsG,
    targetFatG,
  };
}
