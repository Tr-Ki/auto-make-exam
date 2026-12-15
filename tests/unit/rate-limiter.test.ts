import { describe, expect, it } from "vitest";
import { extractClientIp } from "@/lib/security/client-ip";
import {
  createDailyCapStore,
  DailyCapConfigError,
  getVietnamDateKey,
  InMemoryDailyCapStore,
  UpstashDailyCapStore,
} from "@/lib/security/daily-cap";
import {
  createRateLimiter,
  InMemoryRateLimiter,
  RateLimitConfigError,
  UpstashRedisRateLimiter,
} from "@/lib/security/rate-limiter";

describe("Trusted Vercel Client IP Extraction", () => {
  it("uses x-vercel-forwarded-for on Vercel/prod and ignores spoofed client headers", () => {
    const headers = new Headers({
      "x-vercel-forwarded-for": "203.0.113.99",
      "x-forwarded-for": "1.2.3.4, 5.6.7.8",
      "x-client-ip": "9.9.9.9",
      "cf-connecting-ip": "8.8.8.8",
    });

    expect(extractClientIp(headers, { VERCEL: "1", NODE_ENV: "production" })).toBe(
      "203.0.113.99"
    );
  });

  it("ignores untrusted x-forwarded-for / x-client-ip when x-vercel-forwarded-for and x-real-ip are absent on production", () => {
    const spoofedHeaders = new Headers({
      "x-forwarded-for": "10.20.30.40",
      "x-client-ip": "11.22.33.44",
      "cf-connecting-ip": "55.66.77.88",
    });

    expect(
      extractClientIp(spoofedHeaders, { VERCEL: "1", NODE_ENV: "production" })
    ).toBe("unknown-ip");
  });
});

describe("IP RateLimiter & fail-closed configuration", () => {
  it("throws RateLimitConfigError when RATE_LIMIT_IP_RPM is missing or invalid", () => {
    expect(() => createRateLimiter({})).toThrow(RateLimitConfigError);
    expect(() => createRateLimiter({ RATE_LIMIT_IP_RPM: "0" })).toThrow(
      RateLimitConfigError
    );
    expect(() => createRateLimiter({ RATE_LIMIT_IP_RPM: "-5" })).toThrow(
      RateLimitConfigError
    );
  });

  it("fails closed in production when UPSTASH_REDIS_REST_URL or TOKEN is missing", () => {
    expect(() =>
      createRateLimiter({
        NODE_ENV: "production",
        RATE_LIMIT_IP_RPM: "20",
      })
    ).toThrow(RateLimitConfigError);

    const prodLimiter = createRateLimiter({
      NODE_ENV: "production",
      RATE_LIMIT_IP_RPM: "20",
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "token-placeholder",
    });
    expect(prodLimiter).toBeInstanceOf(UpstashRedisRateLimiter);
  });

  it("enforces per-IP limit with InMemoryRateLimiter in development", async () => {
    const limiter = createRateLimiter({
      NODE_ENV: "development",
      RATE_LIMIT_IP_RPM: "3",
    });
    expect(limiter).toBeInstanceOf(InMemoryRateLimiter);

    const r1 = await limiter.check("10.0.0.1");
    const r2 = await limiter.check("10.0.0.1");
    const r3 = await limiter.check("10.0.0.1");
    const r4 = await limiter.check("10.0.0.1");
    const otherIp = await limiter.check("10.0.0.2");

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(true);
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(otherIp.allowed).toBe(true);
  });
});

describe("Global DAILY_GENERATION_CAP (Vietnam timezone + Upstash fail-closed)", () => {
  it("computes YYYY-MM-DD in Asia/Ho_Chi_Minh timezone", () => {
    // 2026-12-15 17:30:00 UTC = 2026-12-16 00:30:00 ICT
    const utcDate = new Date("2026-12-15T17:30:00.000Z");
    expect(getVietnamDateKey(utcDate)).toBe("2026-12-16");
  });

  it("fails closed when DAILY_GENERATION_CAP or prod Upstash env vars are missing", () => {
    expect(() => createDailyCapStore({ NODE_ENV: "development" })).toThrow(
      DailyCapConfigError
    );
    expect(() =>
      createDailyCapStore({ NODE_ENV: "development", DAILY_GENERATION_CAP: "0" })
    ).toThrow(DailyCapConfigError);

    expect(() =>
      createDailyCapStore({
        NODE_ENV: "production",
        DAILY_GENERATION_CAP: "100",
      })
    ).toThrow(DailyCapConfigError);

    const prodCap = createDailyCapStore({
      NODE_ENV: "production",
      DAILY_GENERATION_CAP: "100",
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "token-placeholder",
    });
    expect(prodCap).toBeInstanceOf(UpstashDailyCapStore);
  });

  it("enforces daily cap and resets on next Vietnam day", async () => {
    let fakeNow = new Date("2026-12-15T16:59:00.000Z"); // 23:59 ICT on Dec 15
    const store = new InMemoryDailyCapStore(2, () => fakeNow);

    expect((await store.checkAndIncrement()).allowed).toBe(true);
    expect((await store.checkAndIncrement()).allowed).toBe(true);
    expect((await store.checkAndIncrement()).allowed).toBe(false);

    // 2 minutes later -> 00:01 ICT on Dec 16
    fakeNow = new Date("2026-12-15T17:01:00.000Z");
    const nextDay = await store.checkAndIncrement();
    expect(nextDay.allowed).toBe(true);
    expect(nextDay.dateKey).toBe("2026-12-16");
  });
});
