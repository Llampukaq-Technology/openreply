import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prisma: {
    user: { findUnique: vi.fn() },
    session: { create: vi.fn() },
  },
  cookieSet: vi.fn(),
  requestHeaders: new Headers(),
  signIn: vi.fn(),
  isPublicDemoHost: vi.fn(),
  isLoginThrottled: vi.fn(),
  recordLoginFailure: vi.fn(),
  clearLoginFailures: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/db/client", () => ({ prisma: mocks.prisma }));
vi.mock("next/headers", () => ({
  headers: async () => mocks.requestHeaders,
  cookies: async () => ({ set: mocks.cookieSet, get: vi.fn() }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth", () => ({ EMAIL_PROVIDER_ID: "resend", signIn: mocks.signIn }));
vi.mock("@/lib/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/env")>()),
  isPublicDemoHost: mocks.isPublicDemoHost,
}));
vi.mock("@/lib/login-throttle", () => ({
  isLoginThrottled: mocks.isLoginThrottled,
  recordLoginFailure: mocks.recordLoginFailure,
  clearLoginFailures: mocks.clearLoginFailures,
}));

import { submitLogin } from "../app/login/actions";
import { hashPassword } from "../lib/password";

const INITIAL = { error: null };
let storedHash: string;

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
  vi.stubEnv("ALLOWED_EMAILS", "");
  mocks.requestHeaders = new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" });
  mocks.isPublicDemoHost.mockResolvedValue(false);
  mocks.isLoginThrottled.mockResolvedValue(false);
  storedHash ??= await hashPassword("s3cret-password");
  mocks.prisma.user.findUnique.mockResolvedValue({ id: "user_1", passwordHash: storedHash });
  mocks.prisma.session.create.mockResolvedValue({});
});

describe("submitLogin with a password", () => {
  it("creates a database session, sets the Auth.js cookie and redirects", async () => {
    await expect(
      submitLogin(
        INITIAL,
        form({
          intent: "password",
          email: "  Person@Example.com ",
          password: "s3cret-password",
          callbackUrl: "/members",
        })
      )
    ).rejects.toThrow("NEXT_REDIRECT:/members");

    expect(mocks.prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: "person@example.com" },
      select: { id: true, passwordHash: true },
    });
    const { data } = mocks.prisma.session.create.mock.calls[0][0];
    expect(data.userId).toBe("user_1");
    expect(data.sessionToken).toMatch(/^[0-9a-f-]{36}$/);
    const days = (data.expires.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);

    expect(mocks.cookieSet).toHaveBeenCalledWith(
      "authjs.session-token",
      data.sessionToken,
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/", secure: false })
    );
    expect(mocks.clearLoginFailures).toHaveBeenCalledWith("person@example.com");
  });

  it("uses the __Secure- cookie when the app runs on https", async () => {
    vi.stubEnv("NEXTAUTH_URL", "https://commently.example.com");
    await expect(
      submitLogin(INITIAL, form({ email: "a@b.com", password: "s3cret-password" }))
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      "__Secure-authjs.session-token",
      expect.any(String),
      expect.objectContaining({ secure: true })
    );
  });

  it("never redirects to another origin", async () => {
    await expect(
      submitLogin(
        INITIAL,
        form({ email: "a@b.com", password: "s3cret-password", callbackUrl: "//evil.com" })
      )
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("rejects a wrong password and records the failure by email and IP", async () => {
    await expect(
      submitLogin(INITIAL, form({ email: "a@b.com", password: "wrong-password" }))
    ).resolves.toEqual({ error: "invalid_credentials" });
    expect(mocks.recordLoginFailure).toHaveBeenCalledWith("a@b.com", "203.0.113.9");
    expect(mocks.prisma.session.create).not.toHaveBeenCalled();
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });

  it("gives the same answer for an unknown email or a user without password", async () => {
    mocks.prisma.user.findUnique.mockResolvedValueOnce(null);
    await expect(
      submitLogin(INITIAL, form({ email: "nobody@b.com", password: "whatever-pass" }))
    ).resolves.toEqual({ error: "invalid_credentials" });

    mocks.prisma.user.findUnique.mockResolvedValueOnce({ id: "user_2", passwordHash: null });
    await expect(
      submitLogin(INITIAL, form({ email: "nopass@b.com", password: "whatever-pass" }))
    ).resolves.toEqual({ error: "invalid_credentials" });
    expect(mocks.prisma.session.create).not.toHaveBeenCalled();
  });

  it("refuses addresses outside ALLOWED_EMAILS even with the right password", async () => {
    vi.stubEnv("ALLOWED_EMAILS", "boss@company.com");
    await expect(
      submitLogin(INITIAL, form({ email: "a@b.com", password: "s3cret-password" }))
    ).resolves.toEqual({ error: "invalid_credentials" });
    expect(mocks.prisma.session.create).not.toHaveBeenCalled();
  });

  it("stops before checking the password once throttled", async () => {
    mocks.isLoginThrottled.mockResolvedValue(true);
    await expect(
      submitLogin(INITIAL, form({ email: "a@b.com", password: "s3cret-password" }))
    ).resolves.toEqual({ error: "rate_limited" });
    expect(mocks.prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("validates the email first", async () => {
    await expect(
      submitLogin(INITIAL, form({ email: "not-an-email", password: "x" }))
    ).resolves.toEqual({ error: "invalid_email" });
    expect(mocks.isLoginThrottled).not.toHaveBeenCalled();
  });

  it("is disabled on the public demo host", async () => {
    mocks.isPublicDemoHost.mockResolvedValue(true);
    await expect(
      submitLogin(INITIAL, form({ email: "a@b.com", password: "s3cret-password" }))
    ).resolves.toEqual({ error: "unavailable" });
  });
});

describe("submitLogin with a magic link", () => {
  it("sends the link back to the sanitized callback", async () => {
    await submitLogin(
      INITIAL,
      form({ intent: "link", email: "A@B.com", callbackUrl: "https://evil.com" })
    );
    expect(mocks.signIn).toHaveBeenCalledWith("resend", {
      email: "a@b.com",
      redirectTo: "/dashboard",
    });
    expect(mocks.isLoginThrottled).not.toHaveBeenCalled();
  });

  it("sends 'forgot password' links to the password form in Settings", async () => {
    await submitLogin(
      INITIAL,
      form({ intent: "reset", email: "a@b.com", callbackUrl: "/members" })
    );
    expect(mocks.signIn).toHaveBeenCalledWith("resend", {
      email: "a@b.com",
      redirectTo: "/settings#password",
    });
  });
});
