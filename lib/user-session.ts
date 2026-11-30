/**
 * Database sessions created outside Auth.js.
 *
 * Auth.js only signs in with credentials under JWT sessions, and Commently
 * uses database sessions (revocable from the server). So password sign-in
 * writes the same Session row and the same cookie the magic link flow does;
 * auth(), signOut() and the proxy then treat both sessions identically.
 *
 * The cookie name and flags mirror @auth/core's defaultCookies(): the
 * __Secure- prefix and `secure` apply when the app URL is https, derived the
 * way next-auth's auth() derives it (AUTH_URL / NEXTAUTH_URL first, then the
 * forwarded protocol).
 */

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db/client";

// Same as Auth.js's default; lib/auth.ts sets it explicitly from here so both
// sign-in paths always agree.
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const BASE_COOKIE_NAME = "authjs.session-token";
const SECURE_COOKIE_NAME = `__Secure-${BASE_COOKIE_NAME}`;

export function usesSecureCookies(requestHeaders: Headers): boolean {
  const envUrl = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  if (envUrl) return new URL(envUrl).protocol === "https:";
  const forwarded = requestHeaders.get("x-forwarded-proto") ?? "https";
  return forwarded.replace(/:$/, "").split(",")[0].trim() === "https";
}

export async function createUserSession(userId: string): Promise<void> {
  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.session.create({
    data: { sessionToken, userId, expires },
  });

  const secure = usesSecureCookies(await headers());
  (await cookies()).set(secure ? SECURE_COOKIE_NAME : BASE_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    expires,
  });
}

export async function getCurrentSessionToken(): Promise<string | null> {
  const store = await cookies();
  return (
    store.get(SECURE_COOKIE_NAME)?.value ?? store.get(BASE_COOKIE_NAME)?.value ?? null
  );
}

/** Signs the user out everywhere except the session making the request. */
export async function revokeOtherSessions(userId: string): Promise<number> {
  const currentToken = await getCurrentSessionToken();
  const result = await prisma.session.deleteMany({
    where: {
      userId,
      ...(currentToken ? { sessionToken: { not: currentToken } } : {}),
    },
  });
  return result.count;
}
