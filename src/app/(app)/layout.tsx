import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import type { Locale } from "@/i18n/LocaleProvider";
import { AppShell } from "@/components/layout/app-shell";

export default async function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const rawLocale = (session.user as { locale?: string }).locale;
  const userLocale: Locale | undefined =
    rawLocale === "en" || rawLocale === "th" ? rawLocale : undefined;

  return <AppShell userLocale={userLocale}>{children}</AppShell>;
}
