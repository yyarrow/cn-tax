import { describe, expect, it } from "vitest";
import { ALL_REAL_CITIES, FEATURED_CITIES, FEATURED_CITY_IDS, cityFaq, citySalaryTable, peerCities } from "@/lib/citySeo";

describe("citySeo 热门城市数据与速查表", () => {
  it("首批 30 个热门城市全部存在且均为市级独立口径", () => {
    expect(FEATURED_CITY_IDS).toHaveLength(30);
    expect(FEATURED_CITIES).toHaveLength(30);
    for (const c of FEATURED_CITIES) {
      expect(c.id).not.toBe("other");
      expect(c.quality).toBe("city");
      expect(c.socialMax).toBeGreaterThan(c.socialMin);
      expect(c.housingMax).toBeGreaterThan(c.housingMin);
    }
  });

  it("不同城市同月薪的速查表数值存在真实差异（北京 vs 上海 vs 深圳）", () => {
    const bj = citySalaryTable(FEATURED_CITIES.find((c) => c.id === "beijing")!);
    const sh = citySalaryTable(FEATURED_CITIES.find((c) => c.id === "shanghai")!);
    const sz = citySalaryTable(FEATURED_CITIES.find((c) => c.id === "shenzhen")!);
    expect(bj).toHaveLength(8);
    // 月薪 20,000（索引 4）：上海公积金 7% vs 北京 12%，到手明显不同
    expect(sh[4].socialMonthly).not.toBe(bj[4].socialMonthly);
    expect(sh[4].netAvgMonthly).toBeGreaterThan(bj[4].netAvgMonthly);
    // 月薪 50,000（索引 7）：深圳公积金上限 48,471 高于北京 36,348
    expect(sz[7].housingPersonal).toBeGreaterThan(bj[7].housingPersonal);
    // 累计预扣法：高薪档 1 月到手 > 12 月到手
    expect(bj[4].netJan).toBeGreaterThan(bj[4].netDec);
  });

  it("每个城市 FAQ 包含该城市专属数字且关联城市不含自身", () => {
    const hz = FEATURED_CITIES.find((c) => c.id === "hangzhou")!;
    const rows = citySalaryTable(hz);
    const faq = cityFaq(hz, rows);
    expect(faq).toHaveLength(4);
    expect(faq[0].q).toContain("杭州");
    expect(faq[1].a).toContain(hz.socialMax.toLocaleString("zh-CN"));
    const peers = peerCities(hz);
    expect(peers).toHaveLength(6);
    expect(peers.every((p) => p.id !== hz.id)).toBe(true);
    expect(peers[0].id).toBe("ningbo"); // 同省优先
  });

  it("ALL_REAL_CITIES 排除 other 且覆盖 360+ 城市", () => {
    expect(ALL_REAL_CITIES.length).toBeGreaterThan(360);
    expect(ALL_REAL_CITIES.some((c) => c.id === "other")).toBe(false);
  });
});
