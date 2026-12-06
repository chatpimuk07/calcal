"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Scale, Trash2, TrendingDown, TrendingUp } from "lucide-react";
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
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type WeightRange = "30d" | "90d" | "all";

interface WeightEntry {
  id: string;
  loggedDate: string;
  label: string;
  weightKg: number;
  note: string | null;
}

interface WeightResponse {
  logs: WeightEntry[];
  summary: {
    latestWeightKg: number | null;
    startWeightKg: number | null;
    deltaKg: number | null;
    count: number;
  };
}

export function WeightTracker() {
  const { t } = useLocale();
  const { showToast } = useToast();
  const areaGradientId = useId();

  const [range, setRange] = useState<WeightRange>("30d");
  const [data, setData] = useState<WeightResponse | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [loggedDate, setLoggedDate] = useState(getLocalDateString);
  const [weightKg, setWeightKg] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const endDate = getLocalDateString();

    async function fetchWeight() {
      try {
        const res = await fetch(
          `/api/weight?range=${range}&endDate=${endDate}`
        );
        if (!res.ok || !active) return;
        const json: WeightResponse = await res.json();
        if (active) setData(json);
      } catch {
        // Ignore transient network errors
      }
    }

    fetchWeight();
    return () => {
      active = false;
    };
  }, [range, refreshTick]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numeric = Number(weightKg);
    if (!Number.isFinite(numeric) || numeric < 20 || numeric > 350) {
      showToast({ message: t.weight.saveError, variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/weight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate,
          weightKg: numeric,
          note: note.trim() || null,
        }),
      });
      if (!res.ok) {
        showToast({ message: t.weight.saveError, variant: "error" });
        return;
      }
      setWeightKg("");
      setNote("");
      setRefreshTick((n) => n + 1);
      showToast({ message: t.weight.saved, variant: "success" });
    } catch {
      showToast({ message: t.weight.saveError, variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setData((prev) =>
      prev
        ? { ...prev, logs: prev.logs.filter((entry) => entry.id !== id) }
        : prev
    );
    const res = await fetch(`/api/weight/${id}`, { method: "DELETE" }).catch(
      () => null
    );
    if (res?.ok) {
      showToast({ message: t.weight.deleted });
      setRefreshTick((n) => n + 1);
    } else {
      setRefreshTick((n) => n + 1);
    }
  }

  const ranges: { id: WeightRange; label: string }[] = [
    { id: "30d", label: t.weight.range30d },
    { id: "90d", label: t.weight.range90d },
    { id: "all", label: t.weight.rangeAll },
  ];

  const logs = data?.logs ?? [];
  const summary = data?.summary;
  const recentLogs = [...logs].reverse().slice(0, 5);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-emerald-500" />
            {t.weight.title}
          </CardTitle>
          <CardDescription>{t.weight.subtitle}</CardDescription>
        </CardHeader>

        <div className="flex rounded-xl border border-border bg-surface-muted/50 p-0.5">
          {ranges.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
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

      {/* Quick Weigh-in Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <Label htmlFor="weight-date">{t.logging.date}</Label>
          <Input
            id="weight-date"
            type="date"
            value={loggedDate}
            onChange={(e) => setLoggedDate(e.target.value)}
            required
          />
        </div>
        <div className="sm:col-span-3">
          <Label htmlFor="weight-kg">{t.weight.weightKg}</Label>
          <Input
            id="weight-kg"
            type="number"
            step="0.1"
            min={20}
            max={350}
            placeholder="68.5"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            required
          />
        </div>
        <div className="sm:col-span-5 flex flex-col justify-end gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="weight-note" className="sr-only">
              {t.weight.notePlaceholder}
            </Label>
            <Input
              id="weight-note"
              type="text"
              maxLength={200}
              placeholder={t.weight.notePlaceholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={saving || !weightKg.trim()} className="shrink-0">
            {saving ? t.weight.saving : t.weight.logWeight}
          </Button>
        </div>
      </form>

      {/* Weight KPIs + Line Chart */}
      {logs.length === 0 ? (
        <p className="rounded-xl bg-surface-muted/50 py-6 text-center text-xs text-muted-foreground">
          {t.weight.noData}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-surface-muted p-3">
              <p className="text-xs text-muted-foreground">{t.weight.latest}</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums">
                {summary?.latestWeightKg?.toFixed(1)}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  kg
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-surface-muted p-3">
              <p className="text-xs text-muted-foreground">{t.weight.change}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xl font-bold tabular-nums">
                {summary?.deltaKg !== null && summary?.deltaKg !== undefined ? (
                  <>
                    {summary.deltaKg > 0 ? (
                      <TrendingUp className="h-4 w-4 text-amber-500" />
                    ) : summary.deltaKg < 0 ? (
                      <TrendingDown className="h-4 w-4 text-emerald-500" />
                    ) : null}
                    <span>
                      {summary.deltaKg > 0 ? "+" : ""}
                      {summary.deltaKg.toFixed(1)}
                    </span>
                    <span className="text-xs font-normal text-muted-foreground">
                      kg
                    </span>
                  </>
                ) : (
                  "—"
                )}
              </p>
            </div>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={logs}
                margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id={areaGradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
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
                />
                <YAxis
                  domain={["dataMin - 1", "dataMax + 1"]}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "var(--foreground)",
                  }}
                  labelStyle={{ color: "var(--foreground)" }}
                  itemStyle={{ color: "var(--foreground)" }}
                />
                <Area
                  type="monotone"
                  dataKey="weightKg"
                  name={t.weight.weightKg}
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill={`url(#${areaGradientId})`}
                  dot={{ r: 3.5, fill: "#10b981", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Recent entries */}
          <div className="border-t border-border pt-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {t.weight.recentEntries}
            </p>
            <ul className="divide-y divide-border/60">
              {recentLogs.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {entry.loggedDate}
                    </span>
                    <span className="font-semibold text-foreground tabular-nums">
                      {entry.weightKg.toFixed(1)} kg
                    </span>
                    {entry.note && (
                      <span className="truncate text-muted-foreground">
                        · {entry.note}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t.common.delete}
                    onClick={() => handleDelete(entry.id)}
                    className="h-7 w-7 text-muted-foreground hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Card>
  );
}
