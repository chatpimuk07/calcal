"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signUp } from "@/lib/auth-client";
import { getSafeCallbackUrl } from "@/lib/safe-redirect";
import { useLocale } from "@/i18n/LocaleProvider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useLocale();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const callbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));
  const loginHref =
    callbackUrl !== "/"
      ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : "/login";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t.auth.genericError);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const result = await signUp.email({
        name: trimmedName,
        email: email.trim(),
        password,
      });

      if (result.error) {
        setError(result.error.message || t.auth.genericError);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setError(t.auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t.auth.registerTitle}</CardTitle>
        <CardDescription>{t.auth.registerSubtitle}</CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <div>
          <Label htmlFor="name">{t.auth.name}</Label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            required
            placeholder={t.auth.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="email">{t.auth.email}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder={t.auth.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="password">{t.auth.password}</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            placeholder={t.auth.passwordPlaceholder}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={submitting} className="mt-1">
          {submitting ? t.auth.creatingAccount : t.auth.createAccount}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          {t.auth.haveAccount}{" "}
          <Link
            href={loginHref}
            className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
          >
            {t.auth.signInLink}
          </Link>
        </p>
      </form>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
