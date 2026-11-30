"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { EMAIL_PROVIDER_ID, signIn } from "@/lib/auth";
import { prisma } from "@/lib/db/client";
import { isEmailAllowedToSignIn, isPublicDemoHost } from "@/lib/env";
import {
  clearLoginFailures,
  isLoginThrottled,
  recordLoginFailure,
} from "@/lib/login-throttle";
import { burnPasswordCheck, PASSWORD_MAX_LENGTH, verifyPassword } from "@/lib/password";
import { safeCallbackPath } from "@/lib/safe-redirect";
import { createUserSession } from "@/lib/user-session";

export type LoginError =
  | "invalid_email"
  | "invalid_credentials"
  | "rate_limited"
  | "unavailable";

export interface LoginFormState {
  error: LoginError | null;
}

// Auth.js stores magic-link emails lowercased, so lookups must match that.
const emailSchema = z.string().trim().toLowerCase().email().max(254);

// Where "Forgot your password?" lands: the password form in Settings.
const PASSWORD_RESET_DESTINATION = "/settings#password";

async function clientIp(): Promise<string> {
  const requestHeaders = await headers();
  return (
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

/**
 * Single entry point for the login form. The clicked button sets `intent`:
 *   password -> email + password sign-in
 *   link     -> magic link that returns to callbackUrl
 *   reset    -> magic link that opens the password form in Settings
 */
export async function submitLogin(
  _previous: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  if (await isPublicDemoHost()) return { error: "unavailable" };

  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: "invalid_email" };

  const intent = formData.get("intent");
  if (intent === "link" || intent === "reset") {
    // signIn() redirects to the "check your email" page; nothing after it runs.
    await signIn(EMAIL_PROVIDER_ID, {
      email: email.data,
      redirectTo:
        intent === "reset"
          ? PASSWORD_RESET_DESTINATION
          : safeCallbackPath(formData.get("callbackUrl")),
    });
    return { error: null };
  }

  const rawPassword = formData.get("password");
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const ip = await clientIp();

  if (await isLoginThrottled(email.data, ip)) return { error: "rate_limited" };

  let userId: string | null = null;
  if (
    password.length > 0 &&
    password.length <= PASSWORD_MAX_LENGTH &&
    isEmailAllowedToSignIn(email.data)
  ) {
    const user = await prisma.user.findUnique({
      where: { email: email.data },
      select: { id: true, passwordHash: true },
    });
    if (user?.passwordHash) {
      if (await verifyPassword(password, user.passwordHash)) userId = user.id;
    } else {
      // Same cost as a wrong password, so timing does not reveal accounts.
      await burnPasswordCheck(password);
    }
  }

  if (!userId) {
    await recordLoginFailure(email.data, ip);
    // One message for unknown email, no password set and wrong password.
    return { error: "invalid_credentials" };
  }

  await clearLoginFailures(email.data);
  await createUserSession(userId);
  redirect(safeCallbackPath(formData.get("callbackUrl")));
}
