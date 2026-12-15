import { describe, expect, it } from "vitest";
import {
  COST_CAP_THRESHOLDS,
  DAILY_QUOTAS,
  INPUT_LIMITS,
  NEWBIE_24H_QUOTAS,
  QUOTA_TIMEZONE,
  REFERRAL_POLICY,
} from "@/config/quotas";

describe("Centralized quota and input limits config", () => {
  it("matches agreed daily quotas and 24h newbie limits", () => {
    expect(QUOTA_TIMEZONE).toBe("Asia/Ho_Chi_Minh");
    expect(DAILY_QUOTAS).toEqual({
      exam: 5,
      worksheet: 10,
      lesson_plan: 8,
      regenerate_question: 20,
      extract_file: 3,
    });
    expect(NEWBIE_24H_QUOTAS.exam).toBeLessThan(DAILY_QUOTAS.exam);
    expect(NEWBIE_24H_QUOTAS.extract_file).toBeLessThan(DAILY_QUOTAS.extract_file);
  });

  it("separates 1500-char prompt limit from 12000-char context text limit", () => {
    expect(INPUT_LIMITS.promptMaxChars).toBe(1500);
    expect(INPUT_LIMITS.contextTextMaxChars).toBe(12000);
    expect(COST_CAP_THRESHOLDS.softRatio).toBe(0.8);
    expect(COST_CAP_THRESHOLDS.hardRatio).toBe(1.0);
    expect(REFERRAL_POLICY.monthlyBonusCap).toBe(10);
  });
});
