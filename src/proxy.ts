import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { getSafeCallbackUrl } from "@/lib/safe-redirect";

const AUTH_ROUTES = ["/login", "/register"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  // Optimistic cookie-presence check for protected routes.
  // Do NOT redirect away from auth routes based solely on cookie presence,
  // because an expired/revoked cookie would cause an infinite redirect loop
  // with ProtectedAppLayout's DB-backed getServerSession() check.
  if (!sessionCookie && !isAuthRoute) {
    const loginUrl = new URL("/login", request.url);
    const safeCallback = getSafeCallbackUrl(`${pathname}${search}`, "/");
    if (safeCallback !== "/") {
      loginUrl.searchParams.set("callbackUrl", safeCallback);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|icons).*)",
  ],
};
