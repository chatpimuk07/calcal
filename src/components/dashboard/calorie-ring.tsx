"use client";

import { useLocale } from "@/i18n/LocaleProvider";

interface CalorieRingProps {
  consumed: number;
  target: number;
}

export function CalorieRing({ consumed, target }: CalorieRingProps) {
  const { t } = useLocale();

  const safeTarget = Math.max(target, 1);
  const ratio = consumed / safeTarget;
  const clampedProgress = Math.min(ratio, 1);
  const diff = target - consumed;
  const isOver = diff < 0;

  const size = 168;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clampedProgress);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between sm:px-2">
      {/* Donut Ring */}
      <div className="relative flex h-[168px] w-[168px] items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-surface-muted"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className={
              isOver
                ? "text-rose-500 transition-all duration-500"
                : "text-emerald-500 transition-all duration-500"
            }
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`text-3xl font-bold tracking-tight tabular-nums ${
              isOver ? "text-rose-500" : "text-foreground"
            }`}
          >
            {Math.abs(diff).toLocaleString()}
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {t.common.kcal} {isOver ? t.dashboard.over : t.dashboard.remaining}
          </span>
        </div>
      </div>

      {/* Consumed vs Target Stats */}
      <div className="grid w-full grid-cols-2 gap-3 sm:w-auto sm:min-w-[200px] sm:grid-cols-1">
        <div className="rounded-xl bg-surface-muted p-3">
          <p className="text-xs text-muted-foreground">
            {t.dashboard.consumed}
          </p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {consumed.toLocaleString()}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {t.common.kcal}
            </span>
          </p>
        </div>
        <div className="rounded-xl bg-surface-muted p-3">
          <p className="text-xs text-muted-foreground">{t.dashboard.target}</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {target.toLocaleString()}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {t.common.kcal}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
