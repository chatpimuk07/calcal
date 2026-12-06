"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Flame,
  Home,
  PlusCircle,
  Settings,
  Target,
} from "lucide-react";
import { useLocale, type Locale } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "./theme-toggle";
import { LocaleToggle } from "./locale-toggle";

export function AppShell({
  userLocale,
  children,
}: {
  userLocale?: Locale;
  children: ReactNode;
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
    { href: "/", label: t.nav.dashboard, icon: Home },
    { href: "/log", label: t.nav.log, icon: PlusCircle },
    { href: "/analytics", label: t.nav.analytics, icon: BarChart3 },
    { href: "/goal", label: t.nav.goal, icon: Target },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white">
              <Flame className="h-4 w-4" />
            </span>
            <span className="tracking-tight">{t.app.name}</span>
          </Link>

          <div className="flex items-center gap-1">
            <LocaleToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-24">
        {children}
      </main>

      {/* Mobile-First Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  isActive
                    ? "text-emerald-500"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
