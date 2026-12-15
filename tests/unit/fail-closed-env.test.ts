import { describe, expect, it } from "vitest";
import {
  FailClosedConfigError,
  loadServerBudgetConfig,
} from "@/config/env";

describe("Fail-closed budget configuration", () => {
  it("throws FailClosedConfigError when DAILY_COST_CAP_USD is missing", () => {
    expect(() =>
      loadServerBudgetConfig({ MONTHLY_COST_CAP_USD: "10" })
    ).toThrow(FailClosedConfigError);
  });

  it("throws FailClosedConfigError when MONTHLY_COST_CAP_USD is missing", () => {
    expect(() =>
      loadServerBudgetConfig({ DAILY_COST_CAP_USD: "1" })
    ).toThrow(FailClosedConfigError);
  });

  it("throws when budget values are zero, negative, or non-numeric", () => {
    for (const bad of ["", "0", "-5", "abc", "NaN", "Infinity"]) {
      expect(() =>
        loadServerBudgetConfig({
          DAILY_COST_CAP_USD: bad,
          MONTHLY_COST_CAP_USD: "10",
        })
      ).toThrow(FailClosedConfigError);

      expect(() =>
        loadServerBudgetConfig({
          DAILY_COST_CAP_USD: "1",
          MONTHLY_COST_CAP_USD: bad,
        })
      ).toThrow(FailClosedConfigError);
    }
  });

  it("throws when MONTHLY_COST_CAP_USD is smaller than DAILY_COST_CAP_USD", () => {
    expect(() =>
      loadServerBudgetConfig({
        DAILY_COST_CAP_USD: "5.00",
        MONTHLY_COST_CAP_USD: "2.00",
      })
    ).toThrow(FailClosedConfigError);
  });

  it("parses valid positive budget values and default rate limits", () => {
    const cfg = loadServerBudgetConfig({
      DAILY_COST_CAP_USD: "1.00",
      MONTHLY_COST_CAP_USD: "10.00",
    });
    expect(cfg).toEqual({
      dailyCostCapUsd: 1,
      monthlyCostCapUsd: 10,
      rateLimitUserRpm: 10,
      rateLimitIpRpm: 20,
    });
  });
});
