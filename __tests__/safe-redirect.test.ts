import { beforeEach, describe, expect, it, vi } from "vitest";
import { safeCallbackPath } from "../lib/safe-redirect";

beforeEach(() => {
  vi.stubEnv("NEXTAUTH_URL", "https://commently.example.com");
});

describe("safeCallbackPath", () => {
  it.each([
    ["/campaigns/new?template=x", "/campaigns/new?template=x"],
    ["/settings#password", "/settings#password"],
    ["https://commently.example.com/members", "/members"],
  ])("keeps same-origin destination %s", (input, expected) => {
    expect(safeCallbackPath(input)).toBe(expected);
  });

  it.each([
    "//evil.com/steal",
    "/\\evil.com",
    "https://evil.com/",
    "http://commently.example.com/dashboard",
    "javascript:alert(1)",
    "",
  ])("falls back for %s", (input) => {
    expect(safeCallbackPath(input)).toBe("/dashboard");
  });

  it("falls back for non-string values", () => {
    expect(safeCallbackPath(null)).toBe("/dashboard");
    expect(safeCallbackPath(undefined, "/login")).toBe("/login");
  });
});
