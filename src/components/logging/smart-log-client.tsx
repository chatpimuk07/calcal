"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { LogSource, MealType } from "@prisma/client";
import {
  Camera,
  KeyRound,
  Loader2,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
  Type,
} from "lucide-react";
import { useLocale } from "@/i18n/LocaleProvider";
import { getLocalDateString, isValidDateString } from "@/lib/date";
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
import { QuickRelog, type QuickMealItem } from "./quick-relog";

type Mode = "photo" | "text" | "manual";

interface DraftFoodItem {
  id: string;
  foodName: string;
  servingDescription: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

const MEAL_TYPES: MealType[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

function makeEmptyItem(defaultServing: string): DraftFoodItem {
  return {
    id: crypto.randomUUID(),
    foodName: "",
    servingDescription: defaultServing,
    calories: "",
    proteinG: "0",
    carbsG: "0",
    fatG: "0",
  };
}

function getDefaultMealType(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return "BREAKFAST";
  if (hour < 15) return "LUNCH";
  if (hour < 20) return "DINNER";
  return "SNACK";
}

export function SmartLogClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useLocale();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialDateParam = searchParams.get("date");
  const initialDate =
    initialDateParam && isValidDateString(initialDateParam)
      ? initialDateParam
      : getLocalDateString();

  const [mode, setMode] = useState<Mode>("photo");
  const [loggedDate, setLoggedDate] = useState(initialDate);
  const [mealType, setMealType] = useState<MealType>(getDefaultMealType);

  // Photo AI state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState("");

  // Text AI state
  const [textInput, setTextInput] = useState("");

  // Draft items for review/manual save
  const [source, setSource] = useState<LogSource>("MANUAL");
  const [items, setItems] = useState<DraftFoodItem[]>([]);

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/user/preferences")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setHasApiKey(Boolean(data.user.hasCustomApiKey));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleModeChange(next: Mode) {
    setMode(next);
    setError(null);
    if (next === "manual" && items.length === 0) {
      setSource("MANUAL");
      setItems([makeEmptyItem(t.logging.defaultServing)]);
    }
  }

const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_UPLOAD_DIMENSION = 1024;

async function compressImageForUpload(file: File): Promise<File> {
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = objectUrl;
      });

      const scale = Math.min(
        1,
        MAX_UPLOAD_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
      );
      const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.82)
      );
      if (!blob) return file;

      return new File([blob], "meal.jpg", { type: "image/jpeg" });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_RAW_IMAGE_BYTES) {
      setError(t.logging.fileTooLarge);
      return;
    }

    if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setError(t.logging.unsupportedFileType);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
  }

  async function handleAnalyzePhoto() {
    if (!selectedFile) return;
    setAnalyzing(true);
    setError(null);

    try {
      const uploadFile = await compressImageForUpload(selectedFile);
      if (uploadFile.size > MAX_IMAGE_BYTES) {
        setError(t.logging.fileTooLarge);
        return;
      }

      const formData = new FormData();
      formData.append("image", uploadFile);
      formData.append("locale", locale);
      if (photoNote.trim()) {
        formData.append("note", photoNote.trim());
      }

      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.code === "USER_API_KEY_REQUIRED") {
          setHasApiKey(false);
        }
        setError(data.error || t.logging.analyzeError);
        return;
      }

      if (!Array.isArray(data.items) || data.items.length === 0) {
        setError(t.logging.analyzeError);
        return;
      }

      setSource("AI_PHOTO");
      setItems(
        data.items.map(
          (item: {
            foodName: string;
            servingDescription: string;
            calories: number;
            proteinG: number;
            carbsG: number;
            fatG: number;
          }) => ({
            id: crypto.randomUUID(),
            foodName: item.foodName,
            servingDescription: item.servingDescription,
            calories: String(item.calories),
            proteinG: String(item.proteinG),
            carbsG: String(item.carbsG),
            fatG: String(item.fatG),
          })
        )
      );
    } catch {
      setError(t.logging.analyzeError);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleAnalyzeText() {
    if (!textInput.trim()) return;
    setAnalyzing(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textInput.trim(), locale }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.code === "USER_API_KEY_REQUIRED") {
          setHasApiKey(false);
        }
        setError(data.error || t.logging.analyzeError);
        return;
      }

      if (!Array.isArray(data.items) || data.items.length === 0) {
        setError(t.logging.analyzeError);
        return;
      }

      setSource("AI_TEXT");
      setItems(
        data.items.map(
          (item: {
            foodName: string;
            servingDescription: string;
            calories: number;
            proteinG: number;
            carbsG: number;
            fatG: number;
          }) => ({
            id: crypto.randomUUID(),
            foodName: item.foodName,
            servingDescription: item.servingDescription,
            calories: String(item.calories),
            proteinG: String(item.proteinG),
            carbsG: String(item.carbsG),
            fatG: String(item.fatG),
          })
        )
      );
    } catch {
      setError(t.logging.analyzeError);
    } finally {
      setAnalyzing(false);
    }
  }

  function updateItem(
    id: string,
    field: keyof Omit<DraftFoodItem, "id">,
    value: string
  ) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  const totals = useMemo(() => {
    return items.reduce(
      (acc, item) => ({
        calories: acc.calories + (Number(item.calories) || 0),
        proteinG:
          Math.round((acc.proteinG + (Number(item.proteinG) || 0)) * 10) / 10,
        carbsG:
          Math.round((acc.carbsG + (Number(item.carbsG) || 0)) * 10) / 10,
        fatG: Math.round((acc.fatG + (Number(item.fatG) || 0)) * 10) / 10,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
    );
  }, [items]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (items.length === 0) return;

    if (!isValidDateString(loggedDate)) {
      setError(t.logging.saveError);
      return;
    }

    if (items.some((item) => !item.foodName.trim())) {
      setError(t.logging.saveError);
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate,
          mealType,
          source,
          items: items.map((item) => ({
            foodName: item.foodName.trim(),
            servingDescription: item.servingDescription.trim() || null,
            calories: Math.round(Number(item.calories) || 0),
            proteinG: Number(item.proteinG) || 0,
            carbsG: Number(item.carbsG) || 0,
            fatG: Number(item.fatG) || 0,
          })),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || t.logging.saveError);
        return;
      }

      router.push(`/?date=${loggedDate}`);
      router.refresh();
    } catch {
      setError(t.logging.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickLog(item: QuickMealItem) {
    setError(null);
    const validDate = isValidDateString(loggedDate)
      ? loggedDate
      : getLocalDateString();

    const res = await fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        loggedDate: validDate,
        mealType,
        source: "MANUAL",
        items: [
          {
            foodName: item.foodName,
            servingDescription: item.servingDescription,
            calories: Math.round(item.calories),
            proteinG: item.proteinG,
            carbsG: item.carbsG,
            fatG: item.fatG,
          },
        ],
      }),
    });

    if (!res.ok) {
      showToast({ message: t.logging.saveError, variant: "error" });
      return;
    }

    showToast({
      message: `${t.favorites.quickLogged} (${item.foodName})`,
      variant: "success",
    });
    router.push(`/?date=${validDate}`);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          {t.logging.title}
        </h1>
        <p className="text-sm text-muted-foreground">{t.logging.subtitle}</p>
      </div>

      {/* Date & Meal Type Selector */}
      <Card className="flex flex-col gap-3">
        <div>
          <Label htmlFor="loggedDate">{t.logging.date}</Label>
          <Input
            id="loggedDate"
            type="date"
            value={loggedDate}
            onChange={(e) => setLoggedDate(e.target.value)}
          />
        </div>

        <div>
          <Label>{t.logging.mealType}</Label>
          <div className="grid grid-cols-4 gap-2">
            {MEAL_TYPES.map((mt) => (
              <button
                key={mt}
                type="button"
                onClick={() => setMealType(mt)}
                className={cn(
                  "rounded-xl border py-2 text-xs font-medium transition-colors cursor-pointer",
                  mealType === mt
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                )}
              >
                {t.meals[mt]}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Quick Re-log (Favorites & Recent) */}
      <QuickRelog
        loggedDate={loggedDate}
        mealType={mealType}
        onQuickLog={handleQuickLog}
      />

      {/* Input Mode Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-surface p-1.5">
        <button
          type="button"
          onClick={() => handleModeChange("photo")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition-colors cursor-pointer",
            mode === "photo"
              ? "bg-emerald-500 text-white shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Camera className="h-3.5 w-3.5" />
          <span>{t.logging.photoTab}</span>
        </button>
        <button
          type="button"
          onClick={() => handleModeChange("text")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition-colors cursor-pointer",
            mode === "text"
              ? "bg-emerald-500 text-white shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Type className="h-3.5 w-3.5" />
          <span>{t.logging.textTab}</span>
        </button>
        <button
          type="button"
          onClick={() => handleModeChange("manual")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition-colors cursor-pointer",
            mode === "manual"
              ? "bg-emerald-500 text-white shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <PenLine className="h-3.5 w-3.5" />
          <span>{t.logging.manualTab}</span>
        </button>
      </div>

      {/* Missing API Key Banner on AI tabs */}
      {hasApiKey === false && mode !== "manual" && (
        <Card className="flex items-center justify-between gap-3 border-amber-500/30 bg-amber-500/5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">
                {t.logging.apiKeyRequiredTitle}
              </p>
              <p className="text-xs text-muted-foreground">
                {t.logging.apiKeyRequiredDesc}
              </p>
            </div>
          </div>
          <Link href="/settings" className="shrink-0">
            <Button size="sm">{t.logging.goToSettings}</Button>
          </Link>
        </Card>
      )}

      {/* Photo AI Panel */}
      {mode === "photo" && (
        <Card className="flex flex-col gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            onChange={handleFileChange}
            className="hidden"
          />

          {previewUrl ? (
            <div className="relative overflow-hidden rounded-xl border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={t.logging.photoPreviewAlt}
                className="max-h-64 w-full object-cover"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="absolute right-2.5 bottom-2.5 shadow-sm"
              >
                {t.logging.changePhoto}
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface-muted/50 px-4 py-10 text-center transition-colors hover:border-emerald-500/50 cursor-pointer"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Camera className="h-5 w-5" />
              </span>
              <span className="text-sm font-medium">
                {t.logging.uploadPhoto}
              </span>
              <span className="text-xs text-muted-foreground">
                {t.logging.uploadHint}
              </span>
            </button>
          )}

          <Input
            type="text"
            placeholder={t.logging.optionalNote}
            value={photoNote}
            onChange={(e) => setPhotoNote(e.target.value)}
          />

          <Button
            type="button"
            size="lg"
            disabled={!selectedFile || analyzing || hasApiKey === false}
            onClick={handleAnalyzePhoto}
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {analyzing ? t.logging.analyzing : t.logging.analyze}
          </Button>
        </Card>
      )}

      {/* Text AI Panel */}
      {mode === "text" && (
        <Card className="flex flex-col gap-3">
          <div>
            <Label htmlFor="foodText">{t.logging.textPromptLabel}</Label>
            <textarea
              id="foodText"
              rows={3}
              placeholder={t.logging.textPromptPlaceholder}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          <Button
            type="button"
            size="lg"
            disabled={!textInput.trim() || analyzing || hasApiKey === false}
            onClick={handleAnalyzeText}
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {analyzing ? t.logging.analyzing : t.logging.analyze}
          </Button>
        </Card>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-400"
        >
          {error}
        </p>
      )}

      {/* Review & Edit Form */}
      {items.length > 0 && (
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">
                {t.logging.reviewTitle}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t.logging.reviewDesc}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  makeEmptyItem(t.logging.defaultServing),
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              {t.logging.addItem}
            </Button>
          </div>

          {items.map((item, idx) => (
            <Card key={item.id} className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <CardHeader className="mb-0">
                  <CardTitle className="text-sm">#{idx + 1}</CardTitle>
                  <CardDescription className="sr-only">
                    {t.logging.foodName} {idx + 1}
                  </CardDescription>
                </CardHeader>
                {items.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t.common.delete}
                    onClick={() => removeItem(item.id)}
                    className="h-8 w-8 text-muted-foreground hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor={`item-${item.id}-foodName`}>
                    {t.logging.foodName}
                  </Label>
                  <Input
                    id={`item-${item.id}-foodName`}
                    required
                    value={item.foodName}
                    onChange={(e) =>
                      updateItem(item.id, "foodName", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`item-${item.id}-serving`}>
                    {t.logging.serving}
                  </Label>
                  <Input
                    id={`item-${item.id}-serving`}
                    value={item.servingDescription}
                    onChange={(e) =>
                      updateItem(item.id, "servingDescription", e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <Label htmlFor={`item-${item.id}-cal`}>{t.common.kcal}</Label>
                  <Input
                    id={`item-${item.id}-cal`}
                    type="number"
                    min={0}
                    max={10000}
                    required
                    value={item.calories}
                    onChange={(e) =>
                      updateItem(item.id, "calories", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`item-${item.id}-protein`}>
                    {t.common.protein}
                  </Label>
                  <Input
                    id={`item-${item.id}-protein`}
                    type="number"
                    step="0.1"
                    min={0}
                    max={1000}
                    required
                    value={item.proteinG}
                    onChange={(e) =>
                      updateItem(item.id, "proteinG", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`item-${item.id}-carbs`}>
                    {t.common.carbs}
                  </Label>
                  <Input
                    id={`item-${item.id}-carbs`}
                    type="number"
                    step="0.1"
                    min={0}
                    max={1500}
                    required
                    value={item.carbsG}
                    onChange={(e) =>
                      updateItem(item.id, "carbsG", e.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`item-${item.id}-fat`}>{t.common.fat}</Label>
                  <Input
                    id={`item-${item.id}-fat`}
                    type="number"
                    step="0.1"
                    min={0}
                    max={500}
                    required
                    value={item.fatG}
                    onChange={(e) =>
                      updateItem(item.id, "fatG", e.target.value)
                    }
                  />
                </div>
              </div>
            </Card>
          ))}

          {/* Summary & Save */}
          <Card className="flex items-center justify-between gap-3 bg-surface-muted/60">
            <div className="text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">
                {t.logging.total}: {Math.round(totals.calories).toLocaleString()}{" "}
                {t.common.kcal}
              </p>
              <p className="mt-0.5 tabular-nums">
                P {totals.proteinG}
                {t.common.grams} · C {totals.carbsG}
                {t.common.grams} · F {totals.fatG}
                {t.common.grams}
              </p>
            </div>
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? t.logging.saving : t.logging.saveLog}
            </Button>
          </Card>
        </form>
      )}
    </div>
  );
}
