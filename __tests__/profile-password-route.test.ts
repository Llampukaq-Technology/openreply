import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  prisma: {
    user: { update: vi.fn() },
    session: { deleteMany: vi.fn() },
  },
  cookieGet: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ getCurrentUserId: mocks.getCurrentUserId }));
vi.mock("@/lib/db/client", () => ({ prisma: mocks.prisma }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.cookieGet }),
  headers: async () => new Headers(),
}));

import { PUT } from "../app/api/profile/password/route";
import { verifyPassword } from "../lib/password";

function put(body: unknown) {
  return PUT(
    new NextRequest("http://localhost:3000/api/profile/password", {
      method: "PUT",
      body: JSON.stringify(body),
    })
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUserId.mockResolvedValue("user_1");
  mocks.cookieGet.mockImplementation((name: string) =>
    name === "authjs.session-token" ? { value: "current-token" } : undefined
  );
  mocks.prisma.user.update.mockResolvedValue({});
  mocks.prisma.session.deleteMany.mockResolvedValue({ count: 2 });
});

describe("PUT /api/profile/password", () => {
  it("requires a session", async () => {
    mocks.getCurrentUserId.mockResolvedValue(null);
    const response = await put({ password: "long-enough" });
    expect(response.status).toBe(401);
    expect(mocks.prisma.user.update).not.toHaveBeenCalled();
  });

  it.each([
    [{ password: "short" }, "too_short"],
    [{ password: "x".repeat(129) }, "too_long"],
    [{ nope: true }, "invalid"],
  ])("rejects %j", async (body, error) => {
    const response = await put(body);
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ success: false, error });
    expect(mocks.prisma.user.update).not.toHaveBeenCalled();
  });

  it("stores a hash and signs out every other session", async () => {
    const response = await put({ password: "brand-new-password" });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      data: { hasPassword: true, signedOutSessions: 2 },
    });

    const { where, data } = mocks.prisma.user.update.mock.calls[0][0];
    expect(where).toEqual({ id: "user_1" });
    expect(data.passwordHash).not.toContain("brand-new-password");
    await expect(verifyPassword("brand-new-password", data.passwordHash)).resolves.toBe(true);

    expect(mocks.prisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: "user_1", sessionToken: { not: "current-token" } },
    });
  });
});
