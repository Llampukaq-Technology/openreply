import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth";
import { prisma } from "@/lib/db/client";

const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

function unauthorized() {
  return NextResponse.json(
    { success: false, error: "Unauthorized" },
    { status: 401 }
  );
}

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true, passwordHash: true },
  });

  // Only whether a password exists ever leaves the server, never the hash.
  return NextResponse.json({
    success: true,
    data: user && {
      name: user.name,
      email: user.email,
      hasPassword: Boolean(user.passwordHash),
    },
  });
}

export async function PATCH(request: NextRequest) {
  const userId = await getCurrentUserId();
  if (!userId) return unauthorized();

  const parsed = updateProfileSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid name" },
      { status: 400 }
    );
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name },
    select: { name: true, email: true },
  });

  return NextResponse.json({ success: true, data: user });
}
