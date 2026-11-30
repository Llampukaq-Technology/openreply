/**
 * Brute-force protection for password sign-in.
 *
 * Counts failed attempts in Redis per email and per client IP over a fixed
 * window. Emails are stored as SHA-256 digests, never in clear text.
 *
 * If Redis is unreachable the check fails open (and logs), so an outage of the
 * queue store does not lock every user out; magic links do not depend on it.
 */

import { createHash } from "node:crypto";
import Redis from "ioredis";

export const LOGIN_WINDOW_SECONDS = 15 * 60;
export const MAX_FAILURES_PER_EMAIL = 5;
export const MAX_FAILURES_PER_IP = 20;

const REDIS_TIMEOUT_MS = 2000;

// INCR, and start the window on the first failure only, so later failures
// do not keep pushing the expiry out.
const INCREMENT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return count
`;

let redis: Redis | null = null;

function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL!, {
      // Unlike the BullMQ connection, give up quickly: a login must not hang.
      maxRetriesPerRequest: 1,
      connectTimeout: REDIS_TIMEOUT_MS,
    });
    redis.on("error", (error) => {
      console.error("[login-throttle] Redis error:", error.message);
    });
  }
  return redis;
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Redis timeout")), REDIS_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function emailKey(email: string): string {
  const digest = createHash("sha256").update(email.toLowerCase()).digest("hex");
  return `login-fail:email:${digest}`;
}

function ipKey(ip: string): string {
  return `login-fail:ip:${ip}`;
}

export async function isLoginThrottled(email: string, ip: string): Promise<boolean> {
  try {
    const [emailCount, ipCount] = await withTimeout(
      getRedis().mget(emailKey(email), ipKey(ip))
    );
    return (
      Number(emailCount ?? 0) >= MAX_FAILURES_PER_EMAIL ||
      Number(ipCount ?? 0) >= MAX_FAILURES_PER_IP
    );
  } catch (error) {
    console.error("[login-throttle] check failed, allowing attempt:", error);
    return false;
  }
}

export async function recordLoginFailure(email: string, ip: string): Promise<void> {
  try {
    const client = getRedis();
    await withTimeout(
      Promise.all([
        client.eval(INCREMENT_SCRIPT, 1, emailKey(email), LOGIN_WINDOW_SECONDS),
        client.eval(INCREMENT_SCRIPT, 1, ipKey(ip), LOGIN_WINDOW_SECONDS),
      ])
    );
  } catch (error) {
    console.error("[login-throttle] could not record failure:", error);
  }
}

/** Clears the per-email counter after a successful sign-in. */
export async function clearLoginFailures(email: string): Promise<void> {
  try {
    await withTimeout(getRedis().del(emailKey(email)));
  } catch (error) {
    console.error("[login-throttle] could not clear failures:", error);
  }
}
