"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { MealType } from "@prisma/client";
import { X } from "lucide-react";
import { useLocale } from "@/i18n/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export interface DashboardFoodLog {
  id: string;
  loggedDate: string;
  mealType: MealType;
  foodName: string;
  servingDescription: string | null;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: "AI_PHOTO" | "AI_TEXT" | "MANUAL";
}

interface EditLogModalProps {
  log: DashboardFoodLog;
  onClose: () => void;
  onSaved: (updated: DashboardFoodLog) => void;
}

const MEAL_TYPES: MealType[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"];

export function EditLogModal({ log, onClose, onSaved }: EditLogModalProps) {
  const { t } = useLocale();
  const [foodName, setFoodName] = useState(log.foodName);
  const [servingDescription, setServingDescription] = useState(
    log.servingDescription ?? ""
  );
  const [mealType, setMealType] = useState<MealType>(log.mealType);
  const [calories, setCalories] = useState(String(log.calories));
  const [proteinG, setProteinG] = useState(String(log.proteinG));
  const [carbsG, setCarbsG] = useState(String(log.carbsG));
  const [fatG, setFatG] = useState(String(log.fatG));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = foodName.trim();
    if (!trimmedName) {
      setError(t.logging.saveError);
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/logs/${log.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          foodName: trimmedName,
          servingDescription: servingDescription.trim() || null,
          mealType,
          calories: Math.round(Number(calories) || 0),
          proteinG: Number(proteinG) || 0,
          carbsG: Number(carbsG) || 0,
          fatG: Number(fatG) || 0,
        }),
      });

      if (!res.ok) {
        setError(t.logging.saveError);
        return;
      }

      const data = await res.json();
      onSaved(data.log);
    } catch {
      setError(t.logging.saveError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-meal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="edit-meal-title" className="text-base font-semibold">
            {t.dashboard.editMeal}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.common.cancel}
            onClick={onClose}
            className="h-8 w-8"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <Label htmlFor="edit-foodName">{t.logging.foodName}</Label>
            <Input
              id="edit-foodName"
              required
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="edit-serving">{t.logging.serving}</Label>
              <Input
                id="edit-serving"
                value={servingDescription}
                onChange={(e) => setServingDescription(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="edit-mealType">{t.logging.mealType}</Label>
              <select
                id="edit-mealType"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealType)}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground focus:border-emerald-500 focus:outline-none"
              >
                {MEAL_TYPES.map((mt) => (
                  <option key={mt} value={mt}>
                    {t.meals[mt]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <Label htmlFor="edit-cal">{t.common.kcal}</Label>
              <Input
                id="edit-cal"
                type="number"
                min={0}
                max={10000}
                required
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="edit-p">{t.common.protein}</Label>
              <Input
                id="edit-p"
                type="number"
                step="0.1"
                min={0}
                max={1000}
                required
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="edit-c">{t.common.carbs}</Label>
              <Input
                id="edit-c"
                type="number"
                step="0.1"
                min={0}
                max={1500}
                required
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="edit-f">{t.common.fat}</Label>
              <Input
                id="edit-f"
                type="number"
                step="0.1"
                min={0}
                max={500}
                required
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400"
            >
              {error}
            </p>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t.goal.saving : t.common.save}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
