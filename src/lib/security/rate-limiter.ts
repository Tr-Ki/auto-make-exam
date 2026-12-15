export class RateLimitConfigError extends Error {
  public readonly code = "RATE_LIMIT_CONFIG_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "RateLimitConfigError";
  }
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
}

export interface RateLimiter {
  readonly kind: "memory" | "upstash";
  check(ip: string): Promise<RateLimitResult>;
}

/**
 * In-memory IP rate limiter cho môi trường dev / test local.
 * LƯU Ý: Không đáng tin cậy trên Vercel Serverless (nhiều instance độc lập, cold start reset RAM).
 */
export class InMemoryRateLimiter implements RateLimiter {
  public readonly kind = "memory" as const;
  private readonly store = new Map<string, { count: number; resetAtMs: number }>();

  constructor(
    private readonly maxRequestsPerMinute: number,
    private readonly windowMs = 60_000
  ) {}

  async check(ip: string): Promise<RateLimitResult> {
    const key = ip.trim() || "127.0.0.1";
    const now = Date.now();
    const existing = this.store.get(key);

    if (!existing || now >= existing.resetAtMs) {
      const resetAtMs = now + this.windowMs;
      this.store.set(key, { count: 1, resetAtMs });
      return {
        allowed: true,
        limit: this.maxRequestsPerMinute,
        remaining: Math.max(0, this.maxRequestsPerMinute - 1),
        resetAtMs,
      };
    }

    if (existing.count >= this.maxRequestsPerMinute) {
      return {
        allowed: false,
        limit: this.maxRequestsPerMinute,
        remaining: 0,
        resetAtMs: existing.resetAtMs,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      limit: this.maxRequestsPerMinute,
      remaining: Math.max(0, this.maxRequestsPerMinute - existing.count),
      resetAtMs: existing.resetAtMs,
    };
  }
}

/**
 * Upstash Redis REST Rate Limiter cho môi trường production (Vercel Serverless).
 */
export class UpstashRedisRateLimiter implements RateLimiter {
  public readonly kind = "upstash" as const;

  constructor(
    private readonly restUrl: string,
    private readonly restToken: string,
    private readonly maxRequestsPerMinute: number,
    private readonly windowSec = 60
  ) {}

  async check(ip: string): Promise<RateLimitResult> {
    const cleanIp = ip.trim() || "unknown";
    const bucket = Math.floor(Date.now() / (this.windowSec * 1000));
    const redisKey = `rl:ip:${cleanIp}:${bucket}`;
    const resetAtMs = (bucket + 1) * this.windowSec * 1000;

    const url = `${this.restUrl.replace(/\/$/, "")}/pipeline`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, this.windowSec, "NX"],
      ]),
    });

    if (!res.ok) {
      throw new Error(`UPSTASH_ERROR_${res.status}`);
    }

    const pipelineData = (await res.json()) as Array<{ result?: number }>;
    const count = Number(pipelineData?.[0]?.result ?? 1);
    const allowed = count <= this.maxRequestsPerMinute;

    return {
      allowed,
      limit: this.maxRequestsPerMinute,
      remaining: Math.max(0, this.maxRequestsPerMinute - count),
      resetAtMs,
    };
  }
}

export function createRateLimiter(
  env: Record<string, string | undefined> = process.env
): RateLimiter {
  const rawRpm = (env.RATE_LIMIT_IP_RPM || "").trim();
  if (!rawRpm) {
    throw new RateLimitConfigError(
      "Thiếu biến môi trường RATE_LIMIT_IP_RPM (bắt buộc để chống lạm dụng)."
    );
  }
  const rpm = Number(rawRpm);
  if (!Number.isInteger(rpm) || rpm <= 0) {
    throw new RateLimitConfigError(
      `RATE_LIMIT_IP_RPM="${rawRpm}" phải là số nguyên dương.`
    );
  }

  const upstashUrl = (env.UPSTASH_REDIS_REST_URL || "").trim();
  const upstashToken = (env.UPSTASH_REDIS_REST_TOKEN || "").trim();

  if (env.NODE_ENV === "production") {
    if (!upstashUrl || !upstashToken) {
      throw new RateLimitConfigError(
        "Môi trường production bắt buộc phải cấu hình UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN."
      );
    }
    return new UpstashRedisRateLimiter(upstashUrl, upstashToken, rpm);
  }

  if (upstashUrl && upstashToken) {
    return new UpstashRedisRateLimiter(upstashUrl, upstashToken, rpm);
  }

  return new InMemoryRateLimiter(rpm);
}
