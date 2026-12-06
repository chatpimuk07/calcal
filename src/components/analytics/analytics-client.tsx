"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Plus } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLocale } from "@/i18n/LocaleProvider";
import { getLocalDateString } from "@/lib/date";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type RangeOption = "7d" | "14d" | "30d";

interface AnalyticsDay {
  date: string;
  label: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

interface AnalyticsResponse {
  range: string;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  days: AnalyticsDay[];
  summary: {
    daysLogged: number;
    totalDays: number;
    avgCalories: number;
    avgProteinG: number;
    avgCarbsG: number;
    avgFatG: number;
  };
}

export function AnalyticsClient() {
  const { t } = useLocale();
  const [range, setRange] = useState<RangeOption>("7d");
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const requestKey = `${range}:${retryCount}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    const endDate = getLocalDateString();

    async function fetchAnalytics() {
      try {
        const res = await fetch(
          `/api/analytics?range=${range}&endDate=${endDate}`
        );
        if (!active) return;
        if (!res.ok) {
          setFetchError(true);
          return;
        }
        const json: AnalyticsResponse = await res.json();
        if (active) {
          setData(json);
          setFetchError(false);
        }
      } catch {
        if (active) setFetchError(true);
      } finally {
        if (active) setLoadedKey(requestKey);
      }
    }

    fetchAnalytics();
    return () => {
      active = false;
    };
  }, [range, requestKey]);

  const ranges: { id: RangeOption; label: string }[] = [
    { id: "7d", label: t.analytics.range7d },
    { id: "14d", label: t.analytics.range14d },
    { id: "30d", label: t.analytics.range30d },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {t.analytics.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t.analytics.subtitle}
          </p>
        </div>

        <div className="flex rounded-xl border border-border bg-surface p-1">
          {ranges.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                range === r.id
                  ? "bg-emerald-500 text-white"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <Card className="py-12 text-center text-sm text-muted-foreground">
          {t.common.loading}
        </Card>
      ) : fetchError ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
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
      ) : !data || data.summary.daysLogged === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-muted-foreground">
            <BarChart3 className="h-5 w-5" />
          </span>
          <p className="text-sm text-muted-foreground">{t.analytics.noData}</p>
          <Link href="/log">
            <Button size="md">
              <Plus className="h-4 w-4" />
              {t.dashboard.quickLog}
            </Button>
          </Link>
        </Card>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-3">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                {t.analytics.avgCalories}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {data.summary.avgCalories.toLocaleString()}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  {t.common.kcal}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                {t.dashboard.target}: {data.targetCalories.toLocaleString()}{" "}
                {t.common.kcal}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                {t.analytics.daysLogged}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {data.summary.daysLogged}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  / {data.summary.totalDays}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                P {data.summary.avgProteinG}
                {t.common.grams} · C {data.summary.avgCarbsG}
                {t.common.grams} · F {data.summary.avgFatG}
                {t.common.grams}
              </p>
            </Card>
          </div>

          {/* Daily Calories vs Goal Chart */}
          <Card>
            <CardHeader>
              <CardTitle>{t.analytics.calorieHistory}</CardTitle>
              <CardDescription>
                {t.analytics.goalLine}: {data.targetCalories.toLocaleString()}{" "}
                {t.common.kcal}
              </CardDescription>
            </CardHeader>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={data.days}
                  margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    interval={range === "30d" ? 4 : range === "14d" ? 1 : 0}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--surface-muted)", opacity: 0.6 }}
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      color: "var(--foreground)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    labelStyle={{
                      color: "var(--foreground)",
                      fontWeight: 600,
                    }}
                    itemStyle={{ color: "var(--foreground)" }}
                  />
                  <ReferenceLine
                    y={data.targetCalories}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                  <Bar
                    dataKey="calories"
                    name={t.common.calories}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  >
                    {data.days.map((entry) => (
                      <Cell
                        key={entry.date}
                        fill={
                          entry.calories > data.targetCalories
                            ? "#f43f5e"
                            : "#10b981"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Daily Macros Stacked Bar Chart */}
          <Card>
            <CardHeader>
              <CardTitle>{t.analytics.macroHistory}</CardTitle>
              <CardDescription>
                {t.analytics.macroSplit}: P {data.summary.avgProteinG}
                {t.common.grams} · C {data.summary.avgCarbsG}
                {t.common.grams} · F {data.summary.avgFatG}
                {t.common.grams}
              </CardDescription>
            </CardHeader>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={data.days}
                  margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                    interval={range === "30d" ? 4 : range === "14d" ? 1 : 0}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--surface-muted)", opacity: 0.6 }}
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      color: "var(--foreground)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    labelStyle={{
                      color: "var(--foreground)",
                      fontWeight: 600,
                    }}
                    itemStyle={{ color: "var(--foreground)" }}
                  />
                  <Bar
                    dataKey="proteinG"
                    stackId="macros"
                    name={t.common.protein}
                    fill="#0ea5e9"
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="carbsG"
                    stackId="macros"
                    name={t.common.carbs}
                    fill="#f59e0b"
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="fatG"
                    stackId="macros"
                    name={t.common.fat}
                    fill="#fb7185"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
