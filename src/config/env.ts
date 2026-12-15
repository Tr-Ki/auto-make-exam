/**
 * Fail-closed environment configuration loader for Server AI & Budget Caps.
 *
 * BẮT BUỘC: DAILY_COST_CAP_USD và MONTHLY_COST_CAP_USD phải được khai báo
 * với giá trị số dương hợp lệ. Nếu thiếu hoặc sai, hệ thống từ chối khởi động
 * hoặc từ chối phục vụ API AI (fail-closed).
 */

export class FailClosedConfigError extends Error {
  public readonly code = "FAIL_CLOSED_CONFIG_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "FailClosedConfigError";
  }
}

export interface ServerBudgetConfig {
  dailyCostCapUsd: number;
  monthlyCostCapUsd: number;
  rateLimitUserRpm: number;
  rateLimitIpRpm: number;
}

function parsePositiveFloatEnv(
  env: Record<string, string | undefined>,
  key: string
): number {
  const raw = env[key];
  if (raw === undefined || raw.trim() === "") {
    throw new FailClosedConfigError(
      `Thiếu biến môi trường bắt buộc ${key}. Hệ thống từ chối phục vụ AI (fail-closed).`
    );
  }
  const num = Number(raw.trim());
  if (!Number.isFinite(num) || num <= 0) {
    throw new FailClosedConfigError(
      `Biến môi trường ${key}="${raw}" không hợp lệ (phải là số dương > 0). Hệ thống từ chối phục vụ AI (fail-closed).`
    );
  }
  return Number(num.toFixed(6));
}

function parsePositiveIntEnv(
  env: Record<string, string | undefined>,
  key: string,
  fallback: number
): number {
  const raw = env[key];
  if (raw === undefined || raw.trim() === "") return fallback;
  const num = Number(raw.trim());
  if (!Number.isInteger(num) || num <= 0) {
    throw new FailClosedConfigError(
      `Biến môi trường ${key}="${raw}" phải là số nguyên dương.`
    );
  }
  return num;
}

export function loadServerBudgetConfig(
  env: Record<string, string | undefined> = process.env
): ServerBudgetConfig {
  const dailyCostCapUsd = parsePositiveFloatEnv(env, "DAILY_COST_CAP_USD");
  const monthlyCostCapUsd = parsePositiveFloatEnv(env, "MONTHLY_COST_CAP_USD");

  if (monthlyCostCapUsd < dailyCostCapUsd) {
    throw new FailClosedConfigError(
      `MONTHLY_COST_CAP_USD (${monthlyCostCapUsd}) không được nhỏ hơn DAILY_COST_CAP_USD (${dailyCostCapUsd}).`
    );
  }

  return {
    dailyCostCapUsd,
    monthlyCostCapUsd,
    rateLimitUserRpm: parsePositiveIntEnv(env, "RATE_LIMIT_USER_RPM", 10),
    rateLimitIpRpm: parsePositiveIntEnv(env, "RATE_LIMIT_IP_RPM", 20),
  };
}
