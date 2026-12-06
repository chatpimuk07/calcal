"use client";

import { Award, CheckCircle2, Flame, Sparkles } from "lucide-react";
import { useLocale } from "@/i18n/LocaleProvider";
import { Badge } from "@/components/ui/badge";

export interface StreakInfo {
  currentStreak: number;
  bestStreak: number;
  totalDaysLogged: number;
  loggedToday: boolean;
}

interface StreakBannerProps {
  streak: StreakInfo;
  proteinHit: boolean;
  calorieOnTrack: boolean;
}

export function StreakBanner({
  streak,
  proteinHit,
  calorieOnTrack,
}: StreakBannerProps) {
  const { t } = useLocale();
  const hasStreak = streak.currentStreak > 0;
  const weekWarrior = streak.currentStreak >= 7;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface px-4 py-3 shadow-xs">
      <div className="flex items-center gap-2.5">
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform ${
            hasStreak
              ? "bg-amber-500/15 text-amber-500"
              : "bg-surface-muted text-muted-foreground"
          }`}
        >
          <Flame className={`h-4 w-4 ${hasStreak ? "fill-amber-500/30" : ""}`} />
        </span>

        <div>
          {hasStreak ? (
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-bold tabular-nums">
                {streak.currentStreak}{" "}
                {streak.currentStreak === 1
                  ? t.streak.dayStreak
                  : t.streak.daysStreak}
              </span>
              {streak.bestStreak > 1 && (
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  · {t.streak.best} {streak.bestStreak}
                </span>
              )}
            </div>
          ) : (
            <p className="text-xs font-medium text-muted-foreground">
              {t.streak.startToday}
            </p>
          )}
        </div>
      </div>

      {/* Mini Celebration Badges */}
      <div className="flex flex-wrap items-center gap-1.5">
        {proteinHit && (
          <Badge variant="blue" className="gap-1">
            <Sparkles className="h-3 w-3" />
            {t.streak.proteinHit}
          </Badge>
        )}
        {calorieOnTrack && (
          <Badge variant="emerald" className="gap-1">
            <CheckCircle2 className="h-3 w-3" />
            {t.streak.calorieOnTrack}
          </Badge>
        )}
        {weekWarrior && (
          <Badge variant="amber" className="gap-1">
            <Award className="h-3 w-3" />
            {t.streak.weekWarrior}
          </Badge>
        )}
      </div>
    </div>
  );
}
