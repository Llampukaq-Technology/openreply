"use server";

import { signOut } from "@/lib/auth";

/**
 * Deletes the current database session (magic link or password, they are the
 * same row) and its cookie, then sends the user to the login page.
 */
export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
