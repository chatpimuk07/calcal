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
      barColor: "bg-sky-500",
    },
    {
      label: t.common.carbs,
      value: carbs,
      target: targetCarbs,
      barColor: "bg-amber-500",
    },
    {
      label: t.common.fat,
      value: fat,
      target: targetFat,
      barColor: "bg-rose-400",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {rows.map((row) => {
        const pct =
          row.target > 0 ? Math.min((row.value / row.target) * 100, 100) : 0;
        const isOver = row.target > 0 && row.value > row.target;

        return (
          <div key={row.label} className="rounded-xl bg-surface-muted p-3">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-foreground">{row.label}</span>
              <span
                className={`tabular-nums ${
                  isOver
                    ? "font-medium text-rose-500"
                    : "text-muted-foreground"
                }`}
              >
                {row.value} / {row.target}
                {t.common.grams}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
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
