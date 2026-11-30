import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth";
import { prisma } from "@/lib/db/client";
import { checkPasswordPolicy, hashPassword } from "@/lib/password";
import { revokeOtherSessions } from "@/lib/user-session";

const bodySchema = z.object({ password: z.string() });

/**
 * Creates or replaces the signed-in user's password.
 *
 * No current password is asked for: "Forgot your password?" signs people in
 * with a magic link and sends them here, so the email inbox stays the root of
 * trust. Every other session is signed out, so whoever changes the password
 * (owner or intruder) leaves the other one with the magic link as the way back.
 */
export async function PUT(request: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "invalid" },
      { status: 400 }
    );
  }

  const policyError = checkPasswordPolicy(parsed.data.password);
  if (policyError) {
    return NextResponse.json(
      { success: false, error: policyError },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(parsed.data.password) },
  });
  const signedOutSessions = await revokeOtherSessions(userId);

  return NextResponse.json({
    success: true,
    data: { hasPassword: true, signedOutSessions },
  });
}
