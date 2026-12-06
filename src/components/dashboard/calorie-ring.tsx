"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale } from "@/i18n/LocaleProvider";

interface CalorieRingProps {
  consumed: number;
  target: number;
}

function useAnimatedNumber(targetValue: number, durationMs = 450): number {
  const [display, setDisplay] = useState(targetValue);
  const currentRef = useRef(targetValue);

  useEffect(() => {
    const startValue = currentRef.current;
    const delta = targetValue - startValue;
    if (delta === 0) return;

    let rafId = 0;
    const startTime = performance.now();

    function step(now: number) {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + delta * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [targetValue, durationMs]);

  return display;
}

export function CalorieRing({ consumed, target }: CalorieRingProps) {
  const { t } = useLocale();
  const gradientId = useId();

  const safeTarget = Math.max(target, 1);
  const ratio = consumed / safeTarget;
  const percent = Math.round(ratio * 100);
  const clampedProgress = Math.min(ratio, 1);
  const diff = target - consumed;
  const isOver = diff < 0;

  const animatedDiff = useAnimatedNumber(Math.abs(diff));
  const animatedConsumed = useAnimatedNumber(consumed);

  const size = 180;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clampedProgress);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between sm:px-2">
      {/* Gradient Donut Ring */}
      <div className="relative flex h-[180px] w-[180px] items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 drop-shadow-[0_4px_14px_rgba(16,185,129,0.16)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isOver ? "#fb7185" : "#34d399"} />
              <stop offset="100%" stopColor={isOver ? "#e11d48" : "#0d9488"} />
            </linearGradient>
          </defs>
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
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`text-[32px] font-bold leading-none tracking-tight tabular-nums ${
              isOver ? "text-rose-500" : "text-foreground"
            }`}
          >
            {animatedDiff.toLocaleString()}
          </span>
          <span className="mt-1 text-[11px] font-medium text-muted-foreground">
            {t.common.kcal} {isOver ? t.dashboard.over : t.dashboard.remaining}
          </span>
          <span
            className={`mt-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
              isOver
                ? "bg-rose-500/10 text-rose-500"
                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {percent}%
          </span>
        </div>
      </div>

      {/* Consumed vs Target Stats */}
      <div className="grid w-full grid-cols-2 gap-3 sm:w-auto sm:min-w-[210px] sm:grid-cols-1">
        <div className="rounded-2xl border border-border/60 bg-surface-muted/55 px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {t.dashboard.consumed}
          </p>
          <p className="mt-1 text-xl font-bold tracking-tight tabular-nums">
            {animatedConsumed.toLocaleString()}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {t.common.kcal}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-surface-muted/55 px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {t.dashboard.target}
          </p>
          <p className="mt-1 text-xl font-bold tracking-tight tabular-nums">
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
