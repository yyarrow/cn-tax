import { FEATURED_CITIES, pctLabel, rentAmountOf } from "@/lib/citySeo";
import { computeAll, getCity, type CityPreset } from "@/lib/tax";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

export interface SalaryTierSpec {
  amount: number;
  slug: string;
  label: string;
}

/**
 * 9 个高搜索量月薪档位跨城对比页（不做「城市 × 档位」笛卡尔积，避免薄内容）。
 * 每页用真实引擎实时生成全国 30 个市级口径热门城的税后现金、双边公积金与封顶分析。
 */
export const SALARY_MATRIX_TIERS: readonly SalaryTierSpec[] = [
  { amount: 8000, slug: "8000", label: "8 千" },
  { amount: 10000, slug: "10000", label: "1 万" },
  { amount: 12000, slug: "12000", label: "1.2 万" },
  { amount: 15000, slug: "15000", label: "1.5 万" },
  { amount: 20000, slug: "20000", label: "2 万" },
  { amount: 25000, slug: "25000", label: "2.5 万" },
  { amount: 30000, slug: "30000", label: "3 万" },
  { amount: 40000, slug: "40000", label: "4 万" },
  { amount: 50000, slug: "50000", label: "5 万" },
] as const;

const TIER_BY_SLUG = new Map<string, SalaryTierSpec>(SALARY_MATRIX_TIERS.map((t) => [t.slug, t]));
const TIER_AMOUNT_SET = new Set<number>(SALARY_MATRIX_TIERS.map((t) => t.amount));

export function getSalaryTier(slug: string): SalaryTierSpec | undefined {
  return TIER_BY_SLUG.get(slug);
}

export function hasSalaryMatrixTier(amount: number): boolean {
  return TIER_AMOUNT_SET.has(amount);
}

export interface SalaryCityRow {
  city: CityPreset;
  gross: number;
  socialMonthly: number;
  housingPersonal: number;
  housingBilateral: number;
  annualTax: number;
  taxAvgMonthly: number;
  netAvgMonthly: number;
  netPlusHousingMonthly: number;
  netJan: number;
  netDec: number;
  netAnnual: number;
  effectiveRate: number;
  marginalRate: number;
  socialCapped: boolean;
  housingCapped: boolean;
  rentMonthly: number;
}

export interface SalaryMatrixSummary {
  tier: SalaryTierSpec;
  rows: SalaryCityRow[];
  highestCash: SalaryCityRow;
  lowestCash: SalaryCityRow;
  highestPackage: SalaryCityRow;
  socialCappedCount: number;
  housingCappedCount: number;
  /** 以北京为参考，叠加一线租房扣除（¥1,500/月）全年可省个税 */
  rentTaxSaved: number;
  /** 以北京为参考，叠加独生子女赡养老人（¥3,000/月）全年可省个税 */
  elderlyTaxSaved: number;
}

function calcCityAtSalary(
  city: CityPreset,
  gross: number,
  year: number,
  extra?: { housing?: "none" | "rent"; elderly?: "none" | "only" },
) {
  return computeAll(
    {
      year,
      cityId: city.id,
      segments: [
        {
          id: "s",
          name: "",
          startMonth: 1,
          endMonth: 12,
          monthlySalary: gross,
          social: { mode: "auto" },
        },
      ],
      deductions: {
        children: 0,
        continuingEducation: "none",
        housing: extra?.housing ?? "none",
        rentTier: city.rentTier,
        elderly: extra?.elderly ?? "none",
        elderlySharedAmount: 1500,
        infants: 0,
        seriousIllnessPaid: 0,
        personalPension: 0,
        otherAnnual: 0,
      },
      bonusMode: "auto",
      equity: { taxMode: "combined", events: [] },
    },
    12,
  );
}

/** 计算指定税前月薪在全国 30 个热门城市的到手与五险一金明细（按月均现金到手降序） */
export function buildSalaryMatrix(tier: SalaryTierSpec, year = TAX_YEAR): SalaryMatrixSummary {
  const rows: SalaryCityRow[] = FEATURED_CITIES.map((city) => {
    const res = calcCityAtSalary(city, tier.amount, year);
    const social = res.socials.s;
    const housingPersonal = social.breakdown?.housing ?? 0;
    const housingBilateral = housingPersonal * 2;
    const netAvgMonthly = Math.round(res.annual.netTotal / 12);
    return {
      city,
      gross: tier.amount,
      socialMonthly: social.monthly,
      housingPersonal,
      housingBilateral,
      annualTax: res.annual.totalTax,
      taxAvgMonthly: Math.round(res.annual.totalTax / 12),
      netAvgMonthly,
      netPlusHousingMonthly: Math.round(netAvgMonthly + housingBilateral),
      netJan: Math.round(res.rows[0].net),
      netDec: Math.round(res.rows[11].net),
      netAnnual: Math.round(res.annual.netTotal),
      effectiveRate: res.annual.effectiveRate,
      marginalRate: res.annual.marginalRate,
      socialCapped: tier.amount > city.socialMax,
      housingCapped: tier.amount > city.housingMax,
      rentMonthly: rentAmountOf(city.rentTier),
    };
  });

  rows.sort((a, b) => b.netAvgMonthly - a.netAvgMonthly || b.netPlusHousingMonthly - a.netPlusHousingMonthly);

  const highestCash = rows[0];
  const lowestCash = rows[rows.length - 1];
  const highestPackage = [...rows].sort((a, b) => b.netPlusHousingMonthly - a.netPlusHousingMonthly)[0];
  const socialCappedCount = rows.filter((r) => r.socialCapped).length;
  const housingCappedCount = rows.filter((r) => r.housingCapped).length;

  const bj = getCity("beijing");
  const baseTax = calcCityAtSalary(bj, tier.amount, year).annual.totalTax;
  const rentTax = calcCityAtSalary(bj, tier.amount, year, { housing: "rent" }).annual.totalTax;
  const elderlyTax = calcCityAtSalary(bj, tier.amount, year, { elderly: "only" }).annual.totalTax;

  return {
    tier,
    rows,
    highestCash,
    lowestCash,
    highestPackage,
    socialCappedCount,
    housingCappedCount,
    rentTaxSaved: Math.max(0, Math.round(baseTax - rentTax)),
    elderlyTaxSaved: Math.max(0, Math.round(baseTax - elderlyTax)),
  };
}

function fmtYuan(n: number): string {
  return `${Math.round(n).toLocaleString("zh-CN")} 元`;
}

/** 每个月薪档位专属的 4 条高频数字 FAQ */
export function salaryTierFaq(summary: SalaryMatrixSummary): { q: string; a: string }[] {
  const { tier, rows, highestCash, lowestCash, highestPackage, socialCappedCount, housingCappedCount, rentTaxSaved, elderlyTaxSaved } = summary;
  const bj = rows.find((r) => r.city.id === "beijing")!;
  const sh = rows.find((r) => r.city.id === "shanghai")!;
  const sz = rows.find((r) => r.city.id === "shenzhen")!;
  const hz = rows.find((r) => r.city.id === "hangzhou")!;
  const cashGap = highestCash.netAvgMonthly - lowestCash.netAvgMonthly;

  return [
    {
      q: `${TAX_YEAR} 年税前月薪 ${tier.label}（${tier.amount.toLocaleString("zh-CN")} 元）实际到手多少？`,
      a: `按全国 30 个主要城市 ${DATA_YEAR} 年度参考社保与公积金比例（暂不计专项附加扣除），月薪 ${tier.label} 的月均现金到手区间在 ${fmtYuan(lowestCash.netAvgMonthly)}（${lowestCash.city.name}）到 ${fmtYuan(highestCash.netAvgMonthly)}（${highestCash.city.name}）之间。一线城市参考：北京约 ${fmtYuan(bj.netAvgMonthly)}、上海约 ${fmtYuan(sh.netAvgMonthly)}、深圳约 ${fmtYuan(sz.netAvgMonthly)}、杭州约 ${fmtYuan(hz.netAvgMonthly)}。`,
    },
    {
      q: `同样月薪 ${tier.label}，为什么${highestCash.city.name}比${lowestCash.city.name}每月多到手 ${fmtYuan(cashGap)}？`,
      a: `全国个税税率完全相同，差额主要来自各地公积金常见比例和社保缴费口径。${highestCash.city.name}默认公积金比例为 ${pctLabel(highestCash.city.housingRateDefault)}，而${lowestCash.city.name}常见比例为 ${pctLabel(lowestCash.city.housingRateDefault)}；但若把单位等额配缴的双边公积金算进去，${highestPackage.city.name}的「现金 + 双边公积金」月均合计可达 ${fmtYuan(highestPackage.netPlusHousingMonthly)}。`,
    },
    {
      q: `月薪 ${tier.label} 在哪些城市会触发五险一金上限封顶？`,
      a:
        socialCappedCount > 0 || housingCappedCount > 0
          ? `在 30 个主要城市中，月薪 ${tier.label} 已有 ${socialCappedCount} 个城市达到社保缴费基数上限、${housingCappedCount} 个城市达到公积金基数上限。封顶后超出上限的工资不再多扣对应社保或公积金，因此税前扣除空间不再随月薪线性扩大。`
          : `在 30 个主要城市中，月薪 ${tier.label} 尚未达到任何一座城市的社保或公积金基数上限，全部按实际月薪足额作为缴费基数计算五险一金。`,
    },
    {
      q: `月薪 ${tier.label} 填报专项附加扣除一年能少交多少个税？`,
      a: `以北京月薪 ${tier.label} 为例，如果填报一线城市住房租金（1,500 元/月），全年可少交个税约 ${fmtYuan(rentTaxSaved)}；如果填报独生子女赡养老人（3,000 元/月），全年可少交个税约 ${fmtYuan(elderlyTaxSaved)}。如同时有多项扣除，在个税计算器中勾选即可实时算出精准省税额。`,
    },
  ];
}
