import { describe, expect, it } from "vitest";
import { DATA_YEAR, SETTLEMENT_YEAR, TAX_YEAR, activeTaxYear, isStaleTaxYear, settlementYearFor, yearOptions } from "@/lib/taxYear";

describe("taxYear 年度逻辑", () => {
  it("常量合理", () => {
    expect(TAX_YEAR).toBeGreaterThanOrEqual(2026);
    expect(DATA_YEAR).toBeGreaterThanOrEqual(2026);
    expect(SETTLEMENT_YEAR).toBe(2026);
  });

  it("汇算默认年度：1–6 月为上一年，7–12 月为当年", () => {
    // 2026-12-19：预估 2026 年度汇算
    expect(settlementYearFor(new Date(2026, 11, 19))).toBe(2026);
    // 2027-01-01：跨年第一天打开汇算页，仍默认 2026 年度（2027 年 3–6 月办理）
    expect(settlementYearFor(new Date(2027, 0, 1))).toBe(2026);
    // 2027-03-15：汇算高峰期，默认 2026 年度
    expect(settlementYearFor(new Date(2027, 2, 15))).toBe(2026);
    // 2027-06-30：汇算最后一天，仍默认 2026 年度
    expect(settlementYearFor(new Date(2027, 5, 30))).toBe(2026);
    // 2027-07-01：进入下半年，默认 2027 年度
    expect(settlementYearFor(new Date(2027, 6, 1))).toBe(2027);
  });

  it("activeTaxYear 在跨年后自动前进", () => {
    expect(activeTaxYear(new Date(2026, 11, 19))).toBe(Math.max(TAX_YEAR, 2026));
    expect(activeTaxYear(new Date(2027, 0, 1))).toBe(2027);
  });

  it("yearOptions 给出 2026 / 2027 胶囊，并兼容旧存档年份", () => {
    expect(yearOptions(2026, new Date(2026, 11, 19))).toEqual([2026, 2027]);
    expect(yearOptions(2027, new Date(2027, 0, 1))).toEqual([2026, 2027]);
    expect(yearOptions(2025, new Date(2026, 11, 19))).toEqual([2025, 2026, 2027]);
    expect(yearOptions(2028, new Date(2028, 0, 1))).toEqual([2027, 2028]);
  });

  it("isStaleTaxYear 识别落后存档年份", () => {
    expect(isStaleTaxYear(TAX_YEAR, new Date(TAX_YEAR, 0, 1))).toBe(false);
    expect(isStaleTaxYear(TAX_YEAR - 1, new Date(TAX_YEAR, 0, 1))).toBe(true);
    expect(isStaleTaxYear(2025, new Date(2026, 11, 19))).toBe(true);
    expect(isStaleTaxYear(2026, new Date(2027, 0, 1))).toBe(true);
    expect(isStaleTaxYear(2027, new Date(2027, 0, 1))).toBe(false);
    expect(isStaleTaxYear(2027, new Date(2028, 0, 1))).toBe(true);
  });
});
