"use client";

import { useLocale } from "@/i18n/LocaleProvider";
import { Button } from "@/components/ui/button";

export function LocaleToggle() {
  const { locale, setLocale, t } = useLocale();

  function handleToggle() {
    const next = locale === "en" ? "th" : "en";
    setLocale(next);
    fetch("/api/user/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    }).catch(() => {});
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={t.common.switchLanguage}
      onClick={handleToggle}
      className="font-mono text-xs uppercase"
    >
      {locale === "en" ? "EN" : "TH"}
    </Button>
  );
}
