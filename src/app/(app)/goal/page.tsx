"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { ActivityLevel, Gender, GoalType } from "@prisma/client";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { calculateNutritionTargets } from "@/lib/nutrition";
import { useLocale } from "@/i18n/LocaleProvider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/cn";

const ACTIVITY_OPTIONS: ActivityLevel[] = [
  "SEDENTARY",
  "LIGHT",
  "MODERATE",
  "ACTIVE",
  "VERY_ACTIVE",
];

const GOAL_OPTIONS: GoalType[] = ["LOSE", "MAINTAIN", "GAIN"];

export default function GoalPage() {
  const { t } = useLocale();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");

  const [gender, setGender] = useState<Gender>("MALE");
  const [age, setAge] = useState("26");
  const [heightCm, setHeightCm] = useState("172");
  const [weightKg, setWeightKg] = useState("68");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("MODERATE");
  const [goalType, setGoalType] = useState<GoalType>("MAINTAIN");

  const [customOverrides, setCustomOverrides] = useState(false);
  const [targetCalories, setTargetCalories] = useState("2200");
  const [targetProteinG, setTargetProteinG] = useState("165");
  const [targetCarbsG, setTargetCarbsG] = useState("220");
  const [targetFatG, setTargetFatG] = useState("73");

  const computed = useMemo(() => {
    const parsedAge = Number(age) || 25;
    const parsedHeight = Number(heightCm) || 170;
    const parsedWeight = Number(weightKg) || 65;

    return calculateNutritionTargets({
      gender,
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      activityLevel,
      goalType,
    });
  }, [gender, age, heightCm, weightKg, activityLevel, goalType]);

  useEffect(() => {
    let active = true;
    async function loadGoal() {
      try {
        const res = await fetch("/api/goal");
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data.goal) return;

        const g = data.goal;
        setGender(g.gender);
        setAge(String(g.age));
        setHeightCm(String(g.heightCm));
        setWeightKg(String(g.weightKg));
        setActivityLevel(g.activityLevel);
        setGoalType(g.goalType);
        setTargetCalories(String(g.targetCalories));
        setTargetProteinG(String(g.targetProteinG));
        setTargetCarbsG(String(g.targetCarbsG));
        setTargetFatG(String(g.targetFatG));

        const recommended = calculateNutritionTargets({
          gender: g.gender,
          age: g.age,
          heightCm: g.heightCm,
          weightKg: g.weightKg,
          activityLevel: g.activityLevel,
          goalType: g.goalType,
        });
        const isCustom =
          g.targetCalories !== recommended.targetCalories ||
          g.targetProteinG !== recommended.targetProteinG ||
          g.targetCarbsG !== recommended.targetCarbsG ||
          g.targetFatG !== recommended.targetFatG;
        setCustomOverrides(isCustom);
      } catch {
        // Keep default form values on transient network error
      } finally {
        if (active) setLoading(false);
      }
    }
    loadGoal();
    return () => {
      active = false;
    };
  }, []);

  const displayedCalories = customOverrides
    ? targetCalories
    : String(computed.targetCalories);
  const displayedProtein = customOverrides
    ? targetProteinG
    : String(computed.targetProteinG);
  const displayedCarbs = customOverrides
    ? targetCarbsG
    : String(computed.targetCarbsG);
  const displayedFat = customOverrides
    ? targetFatG
    : String(computed.targetFatG);

  function enableCustomWithCurrent(
    field: "calories" | "protein" | "carbs" | "fat",
    value: string
  ) {
    if (!customOverrides) {
      setTargetCalories(String(computed.targetCalories));
      setTargetProteinG(String(computed.targetProteinG));
      setTargetCarbsG(String(computed.targetCarbsG));
      setTargetFatG(String(computed.targetFatG));
      setCustomOverrides(true);
    }
    if (field === "calories") setTargetCalories(value);
    if (field === "protein") setTargetProteinG(value);
    if (field === "carbs") setTargetCarbsG(value);
    if (field === "fat") setTargetFatG(value);
    setStatus("idle");
  }

  function resetToRecommended() {
    setCustomOverrides(false);
    setStatus("idle");
    setTargetCalories(String(computed.targetCalories));
    setTargetProteinG(String(computed.targetProteinG));
    setTargetCarbsG(String(computed.targetCarbsG));
    setTargetFatG(String(computed.targetFatG));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatus("idle");

    try {
      const res = await fetch("/api/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gender,
          age: Math.round(Number(age)),
          heightCm: Number(heightCm),
          weightKg: Number(weightKg),
          activityLevel,
          goalType,
          targetCalories: Math.round(Number(displayedCalories)),
          targetProteinG: Math.round(Number(displayedProtein)),
          targetCarbsG: Math.round(Number(displayedCarbs)),
          targetFatG: Math.round(Number(displayedFat)),
        }),
      });

      if (!res.ok) {
        setStatus("error");
        return;
      }

      setStatus("saved");
    } catch {
      setStatus("error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        {t.common.loading}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{t.goal.title}</h1>
        <p className="text-sm text-muted-foreground">{t.goal.subtitle}</p>
      </div>

      {/* Body Metrics */}
      <Card className="flex flex-col gap-4">
        <CardHeader className="mb-0">
          <CardTitle>{t.goal.bodyMetrics}</CardTitle>
        </CardHeader>

        <div>
          <Label>{t.goal.gender}</Label>
          <div className="grid grid-cols-2 gap-2">
            {(["MALE", "FEMALE"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => {
                  setGender(option);
                  setCustomOverrides(false);
                  setStatus("idle");
                }}
                className={cn(
                  "h-10 rounded-xl border text-sm font-medium transition-colors cursor-pointer",
                  gender === option
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                )}
              >
                {option === "MALE" ? t.goal.male : t.goal.female}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label htmlFor="age">{t.goal.age}</Label>
            <Input
              id="age"
              type="number"
              min={12}
              max={120}
              required
              value={age}
              onChange={(e) => {
                setAge(e.target.value);
                setCustomOverrides(false);
                setStatus("idle");
              }}
            />
          </div>
          <div>
            <Label htmlFor="height">{t.goal.height}</Label>
            <Input
              id="height"
              type="number"
              step="0.5"
              min={80}
              max={260}
              required
              value={heightCm}
              onChange={(e) => {
                setHeightCm(e.target.value);
                setCustomOverrides(false);
                setStatus("idle");
              }}
            />
          </div>
          <div>
            <Label htmlFor="weight">{t.goal.weight}</Label>
            <Input
              id="weight"
              type="number"
              step="0.1"
              min={20}
              max={350}
              required
              value={weightKg}
              onChange={(e) => {
                setWeightKg(e.target.value);
                setCustomOverrides(false);
                setStatus("idle");
              }}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="activity">{t.goal.activityLevel}</Label>
          <select
            id="activity"
            value={activityLevel}
            onChange={(e) => {
              setActivityLevel(e.target.value as ActivityLevel);
              setCustomOverrides(false);
              setStatus("idle");
            }}
            className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          >
            {ACTIVITY_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {t.goal.activity[lvl]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label>{t.goal.goalType}</Label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {GOAL_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setGoalType(opt);
                  setCustomOverrides(false);
                  setStatus("idle");
                }}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer",
                  goalType === opt
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                )}
              >
                {t.goal.goals[opt]}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* BMR / TDEE Summary */}
      <Card>
        <CardHeader>
          <CardTitle>{t.goal.estimatedEnergy}</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-surface-muted p-3.5">
            <p className="text-xs text-muted-foreground">{t.goal.bmr}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {computed.bmr.toLocaleString()}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {t.common.kcal}
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-surface-muted p-3.5">
            <p className="text-xs text-muted-foreground">{t.goal.tdee}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {computed.tdee.toLocaleString()}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {t.common.kcal}
              </span>
            </p>
          </div>
        </div>
      </Card>

      {/* Editable Daily Targets */}
      <Card className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-2">
          <CardHeader className="mb-0">
            <CardTitle>{t.goal.dailyTargets}</CardTitle>
            <CardDescription>{t.goal.dailyTargetsDesc}</CardDescription>
          </CardHeader>
          {customOverrides && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetToRecommended}
              className="shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.goal.useRecommended}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="targetCalories">
              {t.common.calories} ({t.common.kcal})
            </Label>
            <Input
              id="targetCalories"
              type="number"
              min={800}
              max={10000}
              required
              value={displayedCalories}
              onChange={(e) =>
                enableCustomWithCurrent("calories", e.target.value)
              }
            />
          </div>
          <div>
            <Label htmlFor="targetProtein">
              {t.common.protein} ({t.common.grams})
            </Label>
            <Input
              id="targetProtein"
              type="number"
              min={0}
              max={1000}
              required
              value={displayedProtein}
              onChange={(e) =>
                enableCustomWithCurrent("protein", e.target.value)
              }
            />
          </div>
          <div>
            <Label htmlFor="targetCarbs">
              {t.common.carbs} ({t.common.grams})
            </Label>
            <Input
              id="targetCarbs"
              type="number"
              min={0}
              max={1500}
              required
              value={displayedCarbs}
              onChange={(e) => enableCustomWithCurrent("carbs", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="targetFat">
              {t.common.fat} ({t.common.grams})
            </Label>
            <Input
              id="targetFat"
              type="number"
              min={0}
              max={500}
              required
              value={displayedFat}
              onChange={(e) => enableCustomWithCurrent("fat", e.target.value)}
            />
          </div>
        </div>
      </Card>

      {status === "saved" && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{t.goal.savedSuccess}</span>
        </div>
      )}

      {status === "error" && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-400"
        >
          {t.goal.saveError}
        </p>
      )}

      <Button type="submit" size="lg" disabled={saving}>
        {saving ? t.goal.saving : t.goal.saveGoal}
      </Button>
    </form>
  );
}
