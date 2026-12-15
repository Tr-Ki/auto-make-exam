export class DailyCapConfigError extends Error {
  public readonly code = "DAILY_CAP_CONFIG_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "DailyCapConfigError";
  }
}

export interface DailyCapCheckResult {
  allowed: boolean;
  used: number;
  limit: number;
  dateKey: string;
}

export interface DailyCapStore {
  readonly kind: "memory" | "upstash";
  checkAndIncrement(): Promise<DailyCapCheckResult>;
}

/**
 * Trả về ngày hiện tại dạng YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 */
export function getVietnamDateKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value || "1970";
  const month = parts.find((p) => p.type === "month")?.value || "01";
  const day = parts.find((p) => p.type === "day")?.value || "01";
  return `${year}-${month}-${day}`;
}

export class InMemoryDailyCapStore implements DailyCapStore {
  public readonly kind = "memory" as const;
  private readonly counts = new Map<string, number>();

  constructor(
    private readonly dailyCap: number,
    private readonly nowFn: () => Date = () => new Date()
  ) {}

  async checkAndIncrement(): Promise<DailyCapCheckResult> {
    const dateKey = getVietnamDateKey(this.nowFn());
    const current = this.counts.get(dateKey) || 0;
    if (current >= this.dailyCap) {
      return {
        allowed: false,
        used: current,
        limit: this.dailyCap,
        dateKey,
      };
    }
    const next = current + 1;
    this.counts.set(dateKey, next);
    return {
      allowed: true,
      used: next,
      limit: this.dailyCap,
      dateKey,
    };
  }
}

export class UpstashDailyCapStore implements DailyCapStore {
  public readonly kind = "upstash" as const;

  constructor(
    private readonly restUrl: string,
    private readonly restToken: string,
    private readonly dailyCap: number,
    private readonly nowFn: () => Date = () => new Date()
  ) {}

  async checkAndIncrement(): Promise<DailyCapCheckResult> {
    const dateKey = getVietnamDateKey(this.nowFn());
    const redisKey = `cap:daily:${dateKey}`;
    const url = `${this.restUrl.replace(/\/$/, "")}/pipeline`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        // Giữ key 48h cho đủ vòng đời ngày VN
        ["EXPIRE", redisKey, 172_800, "NX"],
      ]),
    });

    if (!res.ok) {
      throw new Error(`UPSTASH_CAP_ERROR_${res.status}`);
    }

    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 1);
    const allowed = count <= this.dailyCap;

    return {
      allowed,
      used: count,
      limit: this.dailyCap,
      dateKey,
    };
  }
}

export function createDailyCapStore(
  env: Record<string, string | undefined> = process.env
): DailyCapStore {
  const rawCap = (env.DAILY_GENERATION_CAP || "").trim();
  if (!rawCap) {
    throw new DailyCapConfigError(
      "Thiếu biến môi trường DAILY_GENERATION_CAP (trần lượt sinh toàn hệ thống mỗi ngày)."
    );
  }
  const cap = Number(rawCap);
  if (!Number.isInteger(cap) || cap <= 0) {
    throw new DailyCapConfigError(
      `DAILY_GENERATION_CAP="${rawCap}" phải là số nguyên dương.`
    );
  }

  const upstashUrl = (env.UPSTASH_REDIS_REST_URL || "").trim();
  const upstashToken = (env.UPSTASH_REDIS_REST_TOKEN || "").trim();

  if (env.NODE_ENV === "production") {
    if (!upstashUrl || !upstashToken) {
      throw new DailyCapConfigError(
        "Môi trường production bắt buộc cấu hình UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN để đếm DAILY_GENERATION_CAP."
      );
    }
    return new UpstashDailyCapStore(upstashUrl, upstashToken, cap);
  }

  if (upstashUrl && upstashToken) {
    return new UpstashDailyCapStore(upstashUrl, upstashToken, cap);
  }

  return new InMemoryDailyCapStore(cap);
}
