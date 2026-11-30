import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockMget, mockEval, mockDel } = vi.hoisted(() => ({
  mockMget: vi.fn(),
  mockEval: vi.fn(),
  mockDel: vi.fn(),
}));

vi.mock("ioredis", () => {
  const MockRedis = vi.fn().mockImplementation(function (this: Record<string, unknown>) {
    this.mget = mockMget;
    this.eval = mockEval;
    this.del = mockDel;
    this.on = vi.fn();
    return this;
  });
  return { default: MockRedis };
});

vi.stubEnv("REDIS_URL", "redis://localhost:6379");

import {
  clearLoginFailures,
  isLoginThrottled,
  LOGIN_WINDOW_SECONDS,
  MAX_FAILURES_PER_EMAIL,
  MAX_FAILURES_PER_IP,
  recordLoginFailure,
} from "../lib/login-throttle";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("isLoginThrottled", () => {
  it("allows attempts under both limits", async () => {
    mockMget.mockResolvedValue([String(MAX_FAILURES_PER_EMAIL - 1), null]);
    await expect(isLoginThrottled("a@b.com", "1.2.3.4")).resolves.toBe(false);
  });

  it("blocks once the email reaches its limit", async () => {
    mockMget.mockResolvedValue([String(MAX_FAILURES_PER_EMAIL), "0"]);
    await expect(isLoginThrottled("a@b.com", "1.2.3.4")).resolves.toBe(true);
  });

  it("blocks once the IP reaches its limit", async () => {
    mockMget.mockResolvedValue([null, String(MAX_FAILURES_PER_IP)]);
    await expect(isLoginThrottled("a@b.com", "1.2.3.4")).resolves.toBe(true);
  });

  it("fails open when Redis errors", async () => {
    mockMget.mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(isLoginThrottled("a@b.com", "1.2.3.4")).resolves.toBe(false);
  });

  it("never stores the email in clear text", async () => {
    mockMget.mockResolvedValue([null, null]);
    await isLoginThrottled("Person@Example.com", "1.2.3.4");
    const [emailKey, ipKey] = mockMget.mock.calls[0];
    expect(emailKey).toMatch(/^login-fail:email:[0-9a-f]{64}$/);
    expect(emailKey).not.toContain("example");
    expect(ipKey).toBe("login-fail:ip:1.2.3.4");
  });
});

describe("recordLoginFailure / clearLoginFailures", () => {
  it("increments both counters with the window as expiry", async () => {
    mockEval.mockResolvedValue(1);
    await recordLoginFailure("a@b.com", "1.2.3.4");
    expect(mockEval).toHaveBeenCalledTimes(2);
    for (const call of mockEval.mock.calls) {
      expect(call[1]).toBe(1);
      expect(call[3]).toBe(LOGIN_WINDOW_SECONDS);
    }
  });

  it("does not throw when Redis is down", async () => {
    mockEval.mockRejectedValue(new Error("down"));
    mockDel.mockRejectedValue(new Error("down"));
    await expect(recordLoginFailure("a@b.com", "1.2.3.4")).resolves.toBeUndefined();
    await expect(clearLoginFailures("a@b.com")).resolves.toBeUndefined();
  });

  it("clears the email counter using the same key the check reads", async () => {
    mockMget.mockResolvedValue([null, null]);
    mockDel.mockResolvedValue(1);
    await isLoginThrottled("a@b.com", "1.2.3.4");
    await clearLoginFailures("A@B.com");
    expect(mockDel).toHaveBeenCalledWith(mockMget.mock.calls[0][0]);
  });
});
