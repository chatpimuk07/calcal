import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Flame } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LocaleToggle } from "@/components/layout/locale-toggle";

export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getServerSession();
  if (session) {
    redirect("/");
  }

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      <header className="mx-auto flex h-14 w-full max-w-md items-center justify-between px-4">
        <div className="flex items-center gap-2 font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white">
            <Flame className="h-4 w-4" />
          </span>
          <span className="tracking-tight">CalCal</span>
        </div>
        <div className="flex items-center gap-1">
          <LocaleToggle />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
        {children}
      </main>
    </div>
  );
}
