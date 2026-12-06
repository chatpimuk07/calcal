"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  CheckCircle2,
  Globe,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { signOut, useSession } from "@/lib/auth-client";
import { useLocale, type Locale } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const emptySubscribe = () => () => {};

export default function SettingsPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useLocale();

  const [signingOut, setSigningOut] = useState(false);

  // Personal Gemini API key state
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [hasCustomApiKey, setHasCustomApiKey] = useState(false);
  const [apiKeyMasked, setApiKeyMasked] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [keyMessage, setKeyMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    let active = true;
    async function loadPreferences() {
      try {
        const res = await fetch("/api/user/preferences");
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active || !data.user) return;
        setHasCustomApiKey(Boolean(data.user.hasCustomApiKey));
        setApiKeyMasked(data.user.apiKeyMasked ?? null);
      } catch {
        // Ignore transient network errors
      } finally {
        if (active) setPrefsLoaded(true);
      }
    }
    loadPreferences();
    return () => {
      active = false;
    };
  }, []);

  async function handleLanguageChange(nextLocale: Locale) {
    setLocale(nextLocale);
    try {
      await fetch("/api/user/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale }),
      });
    } catch {
      // Local preference is already updated; DB sync is best-effort
    }
  }

  async function handleSaveApiKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!apiKeyInput.trim()) return;

    setSavingKey(true);
    setKeyMessage(null);
    try {
      const res = await fetch("/api/user/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geminiApiKey: apiKeyInput.trim() }),
      });
      if (!res.ok) {
        setKeyMessage({ type: "error", text: t.settings.apiKeyError });
        return;
      }
      const data = await res.json();
      setHasCustomApiKey(Boolean(data.user?.hasCustomApiKey));
      setApiKeyMasked(data.user?.apiKeyMasked ?? null);
      setApiKeyInput("");
      setKeyMessage({ type: "success", text: t.settings.apiKeySaved });
    } catch {
      setKeyMessage({ type: "error", text: t.settings.apiKeyError });
    } finally {
      setSavingKey(false);
    }
  }

  async function handleRemoveApiKey() {
    setSavingKey(true);
    setKeyMessage(null);
    try {
      const res = await fetch("/api/user/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geminiApiKey: null }),
      });
      if (!res.ok) {
        setKeyMessage({ type: "error", text: t.settings.apiKeyError });
        return;
      }
      setHasCustomApiKey(false);
      setApiKeyMasked(null);
      setApiKeyInput("");
      setKeyMessage({ type: "success", text: t.settings.apiKeyRemoved });
    } catch {
      setKeyMessage({ type: "error", text: t.settings.apiKeyError });
    } finally {
      setSavingKey(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } catch {
      // Ignore sign-out network error; user can retry
    } finally {
      setSigningOut(false);
    }
  }

  const themeOptions = [
    { id: "light", label: t.settings.themeLight, icon: Sun },
    { id: "dark", label: t.settings.themeDark, icon: Moon },
    { id: "system", label: t.settings.themeSystem, icon: Monitor },
  ] as const;

  const languageOptions: { id: Locale; label: string }[] = [
    { id: "en", label: "English" },
    { id: "th", label: "ไทย (Thai)" },
  ];

  const activeTheme = isClient ? theme ?? "system" : "system";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          {t.settings.title}
        </h1>
      </div>

      {/* Personal Gemini API Key (BYOK) */}
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardHeader className="mb-0">
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-500" />
              {t.settings.apiKeyTitle}
            </CardTitle>
            <CardDescription>{t.settings.apiKeyDesc}</CardDescription>
          </CardHeader>
          {prefsLoaded && (
            <Badge variant={hasCustomApiKey ? "emerald" : "amber"}>
              {hasCustomApiKey
                ? `${t.settings.apiKeyUsingCustom}${apiKeyMasked ? ` (${apiKeyMasked})` : ""}`
                : t.settings.apiKeyUsingDefault}
            </Badge>
          )}
        </div>

        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
        >
          {t.settings.apiKeyGetLink} →
        </a>

        <form onSubmit={handleSaveApiKey} className="flex flex-col gap-2.5">
          <Input
            type="password"
            autoComplete="off"
            aria-label={t.settings.apiKeyTitle}
            placeholder={t.settings.apiKeyPlaceholder}
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={!apiKeyInput.trim() || savingKey}
            >
              {savingKey ? t.settings.apiKeySaving : t.settings.apiKeySave}
            </Button>

            {hasCustomApiKey && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={savingKey}
                onClick={handleRemoveApiKey}
                className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.settings.apiKeyRemove}
              </Button>
            )}
          </div>
        </form>

        {keyMessage && (
          <div
            role={keyMessage.type === "error" ? "alert" : "status"}
            className={cn(
              "flex items-center gap-2 rounded-xl px-3 py-2 text-xs",
              keyMessage.type === "success"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
            )}
          >
            {keyMessage.type === "success" && (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{keyMessage.text}</span>
          </div>
        )}
      </Card>

      {/* Appearance / Theme */}
      <Card>
        <CardHeader>
          <CardTitle>{t.settings.appearance}</CardTitle>
          <CardDescription>{t.settings.theme}</CardDescription>
        </CardHeader>
        <div className="grid grid-cols-3 gap-2">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition-colors cursor-pointer",
                  activeTheme === opt.id
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Language */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-emerald-500" />
            {t.settings.language}
          </CardTitle>
        </CardHeader>
        <div className="grid grid-cols-2 gap-2">
          {languageOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleLanguageChange(opt.id)}
              className={cn(
                "rounded-xl border py-2.5 text-sm font-medium transition-colors cursor-pointer",
                locale === opt.id
                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Account */}
      <Card className="flex flex-col gap-4">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-emerald-500" />
            {t.settings.account}
          </CardTitle>
        </CardHeader>

        {session?.user && (
          <div className="rounded-xl bg-surface-muted p-3.5 text-sm">
            <p className="font-medium">{session.user.name}</p>
            <p className="text-xs text-muted-foreground">
              {session.user.email}
            </p>
          </div>
        )}

        <Button
          variant="danger"
          size="lg"
          disabled={signingOut}
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          {t.settings.signOut}
        </Button>
      </Card>
    </div>
  );
}
