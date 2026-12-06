"use client";

import { useLocale } from "@/i18n/LocaleProvider";

interface MacroBarsProps {
  protein: number;
  targetProtein: number;
  carbs: number;
  targetCarbs: number;
  fat: number;
  targetFat: number;
}

export function MacroBars({
  protein,
  targetProtein,
  carbs,
  targetCarbs,
  fat,
  targetFat,
}: MacroBarsProps) {
  const { t } = useLocale();

  const rows = [
    {
      label: t.common.protein,
      value: protein,
      target: targetProtein,
      dotColor: "bg-sky-500",
      barColor: "bg-gradient-to-r from-sky-400 to-sky-500",
    },
    {
      label: t.common.carbs,
      value: carbs,
      target: targetCarbs,
      dotColor: "bg-amber-500",
      barColor: "bg-gradient-to-r from-amber-400 to-amber-500",
    },
    {
      label: t.common.fat,
      value: fat,
      target: targetFat,
      dotColor: "bg-rose-400",
      barColor: "bg-gradient-to-r from-rose-400 to-pink-500",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {rows.map((row) => {
        const pct =
          row.target > 0 ? Math.min((row.value / row.target) * 100, 100) : 0;
        const isOver = row.target > 0 && row.value > row.target;

        return (
          <div
            key={row.label}
            className="rounded-2xl border border-border/60 bg-surface-muted/50 p-3.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <span className={`h-2 w-2 rounded-full ${row.dotColor}`} />
                {row.label}
              </span>
              <span
                className={`tabular-nums ${
                  isOver
                    ? "font-semibold text-rose-500"
                    : "text-muted-foreground"
                }`}
              >
                <span className="font-semibold text-foreground">{row.value}</span>
                /{row.target}
                {t.common.grams}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-border/80">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  isOver ? "bg-rose-500" : row.barColor
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
