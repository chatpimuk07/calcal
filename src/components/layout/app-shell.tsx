"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Flame,
  Home,
  Plus,
  Settings,
  Target,
} from "lucide-react";
import { useLocale, type Locale } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "./theme-toggle";
import { LocaleToggle } from "./locale-toggle";

export function AppShell({
  children,
  userLocale,
}: {
  children: ReactNode;
  userLocale?: Locale;
}) {
  const pathname = usePathname();
  const { setLocale, t } = useLocale();
  const syncedLocaleRef = useRef<Locale | undefined>(undefined);

  useEffect(() => {
    if (userLocale && syncedLocaleRef.current !== userLocale) {
      syncedLocaleRef.current = userLocale;
      setLocale(userLocale);
    }
  }, [userLocale, setLocale]);

  const navItems = [
    { href: "/", label: t.nav.dashboard, icon: Home, isPrimary: false },
    { href: "/analytics", label: t.nav.analytics, icon: BarChart3, isPrimary: false },
    { href: "/log", label: t.nav.log, icon: Plus, isPrimary: true },
    { href: "/goal", label: t.nav.goal, icon: Target, isPrimary: false },
    { href: "/settings", label: t.nav.settings, icon: Settings, isPrimary: false },
  ];

  return (
    <div className="min-h-dvh flex flex-col text-foreground">
      {/* Frosted Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link href="/" className="group flex items-center gap-2.5 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-sm shadow-emerald-500/30 transition-transform group-hover:scale-105">
              <Flame className="h-4 w-4" />
            </span>
            <span className="text-[15px] tracking-tight">{t.app.name}</span>
          </Link>

          <div className="flex items-center gap-1 rounded-2xl border border-border/70 bg-surface/70 p-0.5 shadow-2xs">
            <LocaleToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-28 animate-fade-in">
        {children}
      </main>

      {/* Floating Glass Dock Bottom Navigation */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-center rounded-3xl border border-border bg-surface/85 p-1.5 shadow-lg shadow-black/5 backdrop-blur-xl dark:shadow-black/40"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            if (item.isPrimary) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className="flex flex-col items-center justify-center"
                >
                  <span
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-md shadow-emerald-500/30 transition-all hover:scale-105 active:scale-95",
                      isActive && "ring-2 ring-emerald-400/50 ring-offset-2 ring-offset-surface"
                    )}
                  >
                    <Icon className="h-5 w-5 stroke-[2.5]" />
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[10px] font-medium transition-all",
                  isActive
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className={cn("h-[18px] w-[18px]", isActive && "stroke-[2.25]")} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
