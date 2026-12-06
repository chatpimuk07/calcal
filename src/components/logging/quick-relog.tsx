"use client";

import { useEffect, useState } from "react";
import type { MealType } from "@prisma/client";
import { Clock, Loader2, Plus, Star, Trash2 } from "lucide-react";
import { useLocale } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/card";

export interface QuickMealItem {
  id: string;
  foodName: string;
  servingDescription: string | null;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

interface QuickRelogProps {
  loggedDate: string;
  mealType: MealType;
  onQuickLog: (item: QuickMealItem) => Promise<void>;
}

export function QuickRelog({
  loggedDate,
  mealType,
  onQuickLog,
}: QuickRelogProps) {
  const { t } = useLocale();
  const [tab, setTab] = useState<"favorites" | "recent">("favorites");
  const [favorites, setFavorites] = useState<QuickMealItem[]>([]);
  const [recent, setRecent] = useState<QuickMealItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loggingId, setLoggingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadQuickMeals() {
      try {
        const [favRes, recRes] = await Promise.all([
          fetch("/api/favorites"),
          fetch("/api/logs/recent"),
        ]);
        if (!active) return;
        let favList: QuickMealItem[] = [];
        if (favRes.ok) {
          const d = await favRes.json();
          favList = d.favorites ?? [];
          setFavorites(favList);
        }
        if (recRes.ok) {
          const d = await recRes.json();
          const recList: QuickMealItem[] = d.recent ?? [];
          setRecent(recList);
          if (favList.length === 0 && recList.length > 0) {
            setTab("recent");
          }
        }
      } finally {
        if (active) setLoaded(true);
      }
    }
    loadQuickMeals();
    return () => {
      active = false;
    };
  }, []);

  async function handleRemoveFavorite(id: string) {
    setFavorites((prev) => prev.filter((item) => item.id !== id));
    await fetch(`/api/favorites/${id}`, { method: "DELETE" }).catch(() => {});
  }

  async function handleLog(item: QuickMealItem) {
    setLoggingId(item.id);
    try {
      await onQuickLog(item);
    } finally {
      setLoggingId(null);
    }
  }

  if (!loaded || (favorites.length === 0 && recent.length === 0)) {
    return null;
  }

  const list = tab === "favorites" ? favorites : recent;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          {t.favorites.quickRelog}
        </span>

        <div className="flex rounded-lg border border-border bg-surface-muted/60 p-0.5">
          <button
            type="button"
            onClick={() => setTab("favorites")}
            className={cn(
              "flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              tab === "favorites"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Star className="h-3 w-3" />
            {t.favorites.favoritesTab} ({favorites.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("recent")}
            className={cn(
              "flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              tab === "recent"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Clock className="h-3 w-3" />
            {t.favorites.recentTab} ({recent.length})
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <p className="py-2 text-center text-xs text-muted-foreground">
          {tab === "favorites"
            ? t.favorites.noFavorites
            : t.favorites.noRecent}
        </p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {list.map((item) => {
            const isLogging = loggingId === item.id;
            return (
              <div
                key={`${tab}-${item.id}`}
                className="flex min-w-[180px] max-w-[210px] shrink-0 flex-col justify-between gap-2 rounded-xl border border-border bg-surface-muted/40 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <p className="truncate text-xs font-medium text-foreground">
                      {item.foodName}
                    </p>
                    {tab === "favorites" && (
                      <button
                        type="button"
                        aria-label={t.favorites.unstarMeal}
                        onClick={() => handleRemoveFavorite(item.id)}
                        className="text-muted-foreground hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                    {item.calories} {t.common.kcal} · P{item.proteinG} C
                    {item.carbsG} F{item.fatG}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isLogging}
                  onClick={() => handleLog(item)}
                  title={`${loggedDate} · ${mealType}`}
                  className="inline-flex h-7 items-center justify-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-500 hover:text-white disabled:opacity-50 dark:text-emerald-400 dark:hover:text-white cursor-pointer"
                >
                  {isLogging ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Plus className="h-3 w-3" />
                  )}
                  {t.meals[mealType]}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
