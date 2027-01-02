import { describe, expect, it } from "vitest";
import { SALARY_MATRIX_TIERS, buildSalaryMatrix, getSalaryTier, hasSalaryMatrixTier, salaryTierFaq } from "@/lib/salarySeo";

describe("salarySeo 月薪跨城对比矩阵", () => {
  it("提供 9 个高频月薪档位且 lookup 正常", () => {
    expect(SALARY_MATRIX_TIERS).toHaveLength(9);
    expect(getSalaryTier("20000")?.label).toBe("2 万");
    expect(getSalaryTier("99999")).toBeUndefined();
    expect(hasSalaryMatrixTier(20000)).toBe(true);
    expect(hasSalaryMatrixTier(6000)).toBe(false);
  });

  it("月薪 2 万跨 30 城排序正确且含真实城市差异与省税额", () => {
    const m = buildSalaryMatrix(getSalaryTier("20000")!);
    expect(m.rows).toHaveLength(30);
    // 按月均现金到手降序
    for (let i = 1; i < m.rows.length; i++) {
      expect(m.rows[i - 1].netAvgMonthly).toBeGreaterThanOrEqual(m.rows[i].netAvgMonthly);
    }
    expect(m.highestCash.netAvgMonthly).toBeGreaterThan(m.lowestCash.netAvgMonthly);
    expect(m.highestPackage.netPlusHousingMonthly).toBeGreaterThan(m.highestCash.netAvgMonthly);
    expect(m.rentTaxSaved).toBeGreaterThan(0);
    expect(m.elderlyTaxSaved).toBeGreaterThan(m.rentTaxSaved);
    const faq = salaryTierFaq(m);
    expect(faq).toHaveLength(4);
    expect(faq[0].q).toContain("2 万");
  });

  it("高月薪档（5 万）在多数城市触发社保封顶，低月薪档（8 千）全员未封顶", () => {
    const low = buildSalaryMatrix(getSalaryTier("8000")!);
    const high = buildSalaryMatrix(getSalaryTier("50000")!);
    expect(low.socialCappedCount).toBe(0);
    expect(low.housingCappedCount).toBe(0);
    expect(high.socialCappedCount).toBe(30);
    expect(high.housingCappedCount).toBeGreaterThan(20);
  });
});
