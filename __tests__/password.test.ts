import { describe, expect, it } from "vitest";
import {
  burnPasswordCheck,
  checkPasswordPolicy,
  hashPassword,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  verifyPassword,
} from "../lib/password";

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(stored.startsWith("scrypt:16384:8:5:")).toBe(true);
    expect(stored).not.toContain("correct horse battery");
    await expect(verifyPassword("correct horse battery", stored)).resolves.toBe(true);
    await expect(verifyPassword("correct horse batterY", stored)).resolves.toBe(false);
  });

  it("salts every hash", async () => {
    const [a, b] = await Promise.all([hashPassword("same-password"), hashPassword("same-password")]);
    expect(a).not.toBe(b);
  });

  it("treats Unicode-equivalent input as the same password", async () => {
    // "é" precomposed vs "e" + combining accent
    const stored = await hashPassword("café-secret");
    await expect(verifyPassword("café-secret", stored)).resolves.toBe(true);
  });

  it.each([
    ["empty", ""],
    ["wrong scheme", "bcrypt:16384:8:5:c2FsdA==:a2V5"],
    ["too few parts", "scrypt:16384:8:5:c2FsdA=="],
    ["N not a power of two", "scrypt:1000:8:5:c2FsdA==:a2V5"],
    ["N too large", `scrypt:${2 ** 21}:8:5:c2FsdA==:a2V5`],
    ["r out of range", "scrypt:16384:99:5:c2FsdA==:a2V5"],
    ["p out of range", "scrypt:16384:8:0:c2FsdA==:a2V5"],
    ["empty salt", "scrypt:16384:8:5::a2V5"],
  ])("returns false for a malformed stored value (%s)", async (_label, stored) => {
    await expect(verifyPassword("anything", stored)).resolves.toBe(false);
  });

  it("burnPasswordCheck completes without throwing", async () => {
    await expect(burnPasswordCheck("whatever")).resolves.toBeUndefined();
  });
});

describe("checkPasswordPolicy", () => {
  it("enforces the length bounds", () => {
    expect(checkPasswordPolicy("a".repeat(PASSWORD_MIN_LENGTH - 1))).toBe("too_short");
    expect(checkPasswordPolicy("a".repeat(PASSWORD_MIN_LENGTH))).toBeNull();
    expect(checkPasswordPolicy("a".repeat(PASSWORD_MAX_LENGTH))).toBeNull();
    expect(checkPasswordPolicy("a".repeat(PASSWORD_MAX_LENGTH + 1))).toBe("too_long");
  });
});
