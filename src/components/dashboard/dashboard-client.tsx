"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { MealType } from "@prisma/client";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Star,
  Target,
  Trash2,
  Utensils,
} from "lucide-react";
import { useLocale } from "@/i18n/LocaleProvider";
import {
  getLocalDateString,
  isValidDateString,
  shiftDateString,
} from "@/lib/date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DashboardSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { CalorieRing } from "./calorie-ring";
import { MacroBars } from "./macro-bars";
import { StreakBanner, type StreakInfo } from "./streak-banner";
import { EditLogModal, type DashboardFoodLog } from "./edit-log-modal";

interface UserGoalSummary {
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
}

const DEFAULT_GOAL: UserGoalSummary = {
  targetCalories: 2000,
  targetProteinG: 150,
  targetCarbsG: 200,
  targetFatG: 67,
};

const MEAL_ORDER: MealType[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"];

function formatDisplayDate(
  dateStr: string,
  locale: "en" | "th",
  todayLabel: string,
  yesterdayLabel: string
): string {
  const today = getLocalDateString();
  const yesterday = shiftDateString(today, -1);
  if (dateStr === today) return todayLabel;
  if (dateStr === yesterday) return yesterdayLabel;

  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useLocale();
  const { showToast } = useToast();

  const dateParam = searchParams.get("date");
  const selectedDate =
    dateParam && isValidDateString(dateParam)
      ? dateParam
      : getLocalDateString();

  const [goal, setGoal] = useState<UserGoalSummary | null>(null);
  const [hasGoal, setHasGoal] = useState(true);
  const [logs, setLogs] = useState<DashboardFoodLog[]>([]);
  const [streak, setStreak] = useState<StreakInfo | null>(null);
  const [favoriteByName, setFavoriteByName] = useState<Record<string, string>>(
    {}
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [editingLog, setEditingLog] = useState<DashboardFoodLog | null>(null);

  const requestKey = `${selectedDate}:${retryCount}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    const today = getLocalDateString();

    async function fetchDashboard() {
      try {
        const [goalRes, logsRes, streakRes, favRes] = await Promise.all([
          fetch("/api/goal"),
          fetch(`/api/logs?date=${selectedDate}`),
          fetch(`/api/streak?today=${today}`),
          fetch("/api/favorites"),
        ]);

        if (!active) return;

        if (goalRes.ok) {
          const goalData = await goalRes.json();
          if (goalData.goal) {
            setGoal(goalData.goal);
            setHasGoal(true);
          } else {
            setGoal(null);
            setHasGoal(false);
          }
        }

        if (logsRes.ok) {
          const logsData = await logsRes.json();
          setLogs(logsData.logs ?? []);
          setFetchError(false);
        } else {
          setLogs([]);
          setFetchError(true);
        }

        if (streakRes.ok) {
          const streakData: StreakInfo = await streakRes.json();
          setStreak(streakData);
        }

        if (favRes.ok) {
          const favData = await favRes.json();
          const map: Record<string, string> = {};
          for (const fav of favData.favorites ?? []) {
            map[String(fav.foodName).trim().toLowerCase()] = fav.id;
          }
          setFavoriteByName(map);
        }
      } catch {
        if (active) {
          setLogs([]);
          setFetchError(true);
        }
      } finally {
        if (active) setLoadedKey(requestKey);
      }
    }

    fetchDashboard();
    return () => {
      active = false;
    };
  }, [selectedDate, requestKey]);

  function navigateDate(nextDate: string) {
    setActionError(null);
    router.replace(`/?date=${nextDate}`);
  }

  async function handleToggleFavorite(item: DashboardFoodLog) {
    const key = item.foodName.trim().toLowerCase();
    const existingFavId = favoriteByName[key];

    if (existingFavId) {
      setFavoriteByName((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      const res = await fetch(`/api/favorites/${existingFavId}`, {
        method: "DELETE",
      }).catch(() => null);
      if (res?.ok) {
        showToast({ message: t.favorites.removedFromFavorites });
      }
      return;
    }

    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          foodName: item.foodName,
          servingDescription: item.servingDescription,
          calories: item.calories,
          proteinG: item.proteinG,
          carbsG: item.carbsG,
          fatG: item.fatG,
          defaultMealType: item.mealType,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.favorite?.id) {
          setFavoriteByName((prev) => ({ ...prev, [key]: data.favorite.id }));
        }
        showToast({
          message: t.favorites.addedToFavorites,
          variant: "success",
        });
      }
    } catch {
      // Ignore transient error
    }
  }

  async function handleRestoreDeleted(item: DashboardFoodLog) {
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate: item.loggedDate,
          mealType: item.mealType,
          source: item.source,
          items: [
            {
              foodName: item.foodName,
              servingDescription: item.servingDescription,
              calories: item.calories,
              proteinG: item.proteinG,
              carbsG: item.carbsG,
              fatG: item.fatG,
            },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const restored = data.logs?.[0];
        if (restored) {
          setLogs((current) => [...current, restored]);
          showToast({ message: t.toast.restored, variant: "success" });
        }
      }
    } catch {
      setRetryCount((c) => c + 1);
    }
  }

  async function handleDelete(id: string) {
    setActionError(null);
    const removedIndex = logs.findIndex((item) => item.id === id);
    const removedItem = removedIndex >= 0 ? logs[removedIndex] : null;
    setLogs((current) => current.filter((item) => item.id !== id));

    try {
      const res = await fetch(`/api/logs/${id}`, { method: "DELETE" });
      if (!res.ok) {
        throw new Error("Delete failed");
      }
      if (removedItem) {
        showToast({
          message: `${t.toast.deleted}: ${removedItem.foodName}`,
          actionLabel: t.toast.undo,
          onAction: () => {
            void handleRestoreDeleted(removedItem);
          },
          durationMs: 5000,
        });
      }
    } catch {
      if (removedItem) {
        setLogs((current) => {
          if (current.some((item) => item.id === removedItem.id)) return current;
          const next = [...current];
          next.splice(Math.min(removedIndex, next.length), 0, removedItem);
          return next;
        });
      }
      setActionError(t.dashboard.deleteError);
    }
  }

  function handleSavedEdit(updated: DashboardFoodLog) {
    setLogs((current) =>
      current.map((item) => (item.id === updated.id ? updated : item))
    );
    setEditingLog(null);
    showToast({ message: t.toast.updated, variant: "success" });
  }

  const totals = useMemo(() => {
    return logs.reduce(
      (acc, log) => ({
        calories: acc.calories + log.calories,
        proteinG: Math.round((acc.proteinG + log.proteinG) * 10) / 10,
        carbsG: Math.round((acc.carbsG + log.carbsG) * 10) / 10,
        fatG: Math.round((acc.fatG + log.fatG) * 10) / 10,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );
  }, [logs]);

  const groupedMeals = useMemo(() => {
    const map = new Map<MealType, DashboardFoodLog[]>();
    for (const mt of MEAL_ORDER) map.set(mt, []);
    for (const log of logs) {
      map.get(log.mealType)?.push(log);
    }
    return MEAL_ORDER.map((mealType) => {
      const items = map.get(mealType) ?? [];
      const kcal = items.reduce((sum, item) => sum + item.calories, 0);
      return { mealType, items, kcal };
    }).filter((group) => group.items.length > 0);
  }, [logs]);

  const activeGoal = goal ?? DEFAULT_GOAL;
  const isAtMaxDate = selectedDate >= getLocalDateString();

  function getSourceLabel(source: DashboardFoodLog["source"]) {
    if (source === "AI_PHOTO") return t.dashboard.aiPhoto;
    if (source === "AI_TEXT") return t.dashboard.aiText;
    return t.dashboard.manual;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Date Navigation Bar */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label={t.dashboard.previousDay}
          onClick={() => navigateDate(shiftDateString(selectedDate, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex flex-col items-center">
          <h1 className="text-base font-semibold tracking-tight">
            {formatDisplayDate(
              selectedDate,
              locale,
              t.common.today,
              t.common.yesterday
            )}
          </h1>
          <span className="text-xs text-muted-foreground tabular-nums">
            {selectedDate}
          </span>
        </div>

        <Button
          variant="outline"
          size="icon"
          aria-label={t.dashboard.nextDay}
          disabled={isAtMaxDate}
          onClick={() => navigateDate(shiftDateString(selectedDate, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Streak & Celebration Badges */}
      {!loading && streak && (
        <StreakBanner
          streak={streak}
          proteinHit={
            totals.calories > 0 &&
            activeGoal.targetProteinG > 0 &&
            totals.proteinG >= activeGoal.targetProteinG
          }
          calorieOnTrack={
            totals.calories > 0 &&
            totals.calories >= activeGoal.targetCalories * 0.8 &&
            totals.calories <= activeGoal.targetCalories * 1.05
          }
        />
      )}

      {/* Prompt to set Goal if new user */}
      {!loading && !hasGoal && (
        <Card className="flex items-center justify-between gap-3 border-emerald-500/30 bg-emerald-500/5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Target className="h-4 w-4" />
            </span>
            <p className="text-xs text-foreground">{t.dashboard.setGoalPrompt}</p>
          </div>
          <Link href="/goal" className="shrink-0">
            <Button size="sm">{t.dashboard.setGoalCta}</Button>
          </Link>
        </Card>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* Calorie Ring & Macro Bars */}
          <Card className="flex flex-col gap-5">
            <CalorieRing
              consumed={totals.calories}
              target={activeGoal.targetCalories}
            />
            <MacroBars
              protein={totals.proteinG}
              targetProtein={activeGoal.targetProteinG}
              carbs={totals.carbsG}
              targetCarbs={activeGoal.targetCarbsG}
              fat={totals.fatG}
              targetFat={activeGoal.targetFatG}
            />
          </Card>

          {/* Meals Section Header */}
          <div className="flex items-center justify-between pt-1">
            <h2 className="text-base font-semibold tracking-tight">
              {t.dashboard.meals}
            </h2>
            <Link href={`/log?date=${selectedDate}`}>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                {t.dashboard.addFood}
              </Button>
            </Link>
          </div>

          {/* Action Error */}
          {actionError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-4 py-3 text-xs text-rose-600 dark:text-rose-400"
            >
              {actionError}
            </p>
          )}

          {/* Meal List */}
          {fetchError ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
            {t.common.loadError}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRetryCount((c) => c + 1)}
          >
            {t.common.retry}
          </Button>
        </Card>
      ) : groupedMeals.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted-foreground">
            <Utensils className="h-5 w-5" />
          </span>
          <p className="text-sm text-muted-foreground">{t.dashboard.noLogs}</p>
          <Link href={`/log?date=${selectedDate}`}>
            <Button size="md">
              <Plus className="h-4 w-4" />
              {t.dashboard.quickLog}
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {groupedMeals.map(({ mealType, items, kcal }) => (
            <Card key={mealType} className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <h3 className="text-sm font-semibold">{t.meals[mealType]}</h3>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {kcal.toLocaleString()} {t.common.kcal}
                </span>
              </div>

              <ul className="divide-y divide-border/70">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-medium">
                          {item.foodName}
                        </span>
                        <Badge
                          variant={
                            item.source === "MANUAL" ? "default" : "emerald"
                          }
                          className="text-[10px]"
                        >
                          {getSourceLabel(item.source)}
                        </Badge>
                      </div>
                      {item.servingDescription && (
                        <p className="text-xs text-muted-foreground">
                          {item.servingDescription}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                        <span className="font-medium text-foreground">
                          {item.calories} {t.common.kcal}
                        </span>{" "}
                        · P {item.proteinG}
                        {t.common.grams} · C {item.carbsG}
                        {t.common.grams} · F {item.fatG}
                        {t.common.grams}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={
                          favoriteByName[item.foodName.trim().toLowerCase()]
                            ? t.favorites.unstarMeal
                            : t.favorites.starMeal
                        }
                        onClick={() => handleToggleFavorite(item)}
                        className={`h-8 w-8 ${
                          favoriteByName[item.foodName.trim().toLowerCase()]
                            ? "text-amber-500 hover:text-amber-600"
                            : "text-muted-foreground hover:text-amber-500"
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            favoriteByName[item.foodName.trim().toLowerCase()]
                              ? "fill-amber-500"
                              : ""
                          }`}
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t.common.edit}
                        onClick={() => setEditingLog(item)}
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t.common.delete}
                        onClick={() => handleDelete(item.id)}
                        className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
        </>
      )}

      {editingLog && (
        <EditLogModal
          log={editingLog}
          onClose={() => setEditingLog(null)}
          onSaved={handleSavedEdit}
        />
      )}
    </div>
  );
}
