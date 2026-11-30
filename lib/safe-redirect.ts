import { getBaseUrl } from "@/lib/env";

/**
 * Turns a user-supplied callbackUrl into a same-origin path, or `fallback`.
 *
 * Accepts relative paths and absolute URLs on the app's own origin (Auth.js
 * sends the latter). Anything that resolves to another origin, including
 * protocol-relative tricks like `//evil.com` or `/\evil.com`, is rejected, so
 * the login form can never be used as an open redirect.
 */
export function safeCallbackPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || value.length === 0) return fallback;

  const base = new URL(getBaseUrl());
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return fallback;
  }

  if (url.origin !== base.origin) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
