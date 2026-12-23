import { CITY_PRESETS, SAD_STANDARD, computeAll, getCity, type CityPreset } from "@/lib/tax";
import { regionForCity } from "@/lib/pension";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

/**
 * 首批 30 个热门城市独立落地页（全部满足 quality === "city"，具备独立市级社保/公积金公布口径）。
 * 控制规模避免用全省统一口径复制出薄内容/门页；其余 340 城由 /social-base 总表承接。
 */
export const FEATURED_CITY_IDS = [
  "beijing",
  "shanghai",
  "guangzhou",
  "shenzhen",
  "hangzhou",
  "chengdu",
  "chongqing",
  "wuhan",
  "nanjing",
  "jiangsu-suzhou",
  "xian",
  "changsha",
  "tianjin",
  "zhengzhou",
  "dongguan",
  "qingdao",
  "ningbo",
  "hefei",
  "foshan",
  "xiamen",
  "fujian-fuzhou",
  "jinan",
  "wuxi",
  "zhuhai",
  "shijiazhuang",
  "taiyuan",
  "nanchang",
  "haikou",
  "guiyang",
  "wulumuqi",
] as const;

export type FeaturedCityId = (typeof FEATURED_CITY_IDS)[number];

const FEATURED_SET = new Set<string>(FEATURED_CITY_IDS);

export function isFeaturedCity(id: string): boolean {
  return FEATURED_SET.has(id);
}

export const FEATURED_CITIES: CityPreset[] = FEATURED_CITY_IDS.map((id) => getCity(id));

export const SALARY_TIERS = [6000, 8000, 10000, 15000, 20000, 25000, 30000, 50000] as const;

export interface CitySalaryRow {
  gross: number;
  socialMonthly: number;
  housingPersonal: number;
  housingBilateral: number;
  annualTax: number;
  taxAvgMonthly: number;
  netAvgMonthly: number;
  netJan: number;
  netDec: number;
  netAnnual: number;
  effectiveRate: number;
  marginalRate: number;
}

/** 按该城市现行社保/公积金参考口径，构建时计算各档月薪税后速查表（全年 12 个月、默认无专项附加） */
export function citySalaryTable(city: CityPreset, year = TAX_YEAR): CitySalaryRow[] {
  return SALARY_TIERS.map((gross) => {
    const res = computeAll(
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
          housing: "none",
          rentTier: city.rentTier,
          elderly: "none",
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
    const social = res.socials.s;
    const housingPersonal = social.breakdown?.housing ?? 0;
    return {
      gross,
      socialMonthly: social.monthly,
      housingPersonal,
      housingBilateral: housingPersonal * 2,
      annualTax: res.annual.totalTax,
      taxAvgMonthly: Math.round(res.annual.totalTax / 12),
      netAvgMonthly: Math.round(res.annual.netTotal / 12),
      netJan: Math.round(res.rows[0].net),
      netDec: Math.round(res.rows[11].net),
      netAnnual: Math.round(res.annual.netTotal),
      effectiveRate: res.annual.effectiveRate,
      marginalRate: res.annual.marginalRate,
    };
  });
}

export function rentAmountOf(tier: 1 | 2 | 3): number {
  return tier === 1 ? SAD_STANDARD.rentTier1 : tier === 2 ? SAD_STANDARD.rentTier2 : SAD_STANDARD.rentTier3;
}

export function pctLabel(r: number): string {
  return `${+(r * 100).toFixed(2)}%`;
}

function fmtYuan(n: number): string {
  return `${Math.round(n).toLocaleString("zh-CN")} 元`;
}

/** 每个城市独立的 4 条高频数字问答（用于页面可见 FAQ 与 FAQPage JSON-LD） */
export function cityFaq(city: CityPreset, rows: CitySalaryRow[]): { q: string; a: string }[] {
  const r20 = rows.find((r) => r.gross === 20000)!;
  const r10 = rows.find((r) => r.gross === 10000)!;
  const rent = rentAmountOf(city.rentTier);
  const region = regionForCity(city.id, city.provinceId);
  const housingPct = pctLabel(city.housingRateDefault);
  const medText = `${pctLabel(city.medicalRate)}${city.medicalFixed > 0 ? ` + ${city.medicalFixed} 元` : ""}`;

  return [
    {
      q: `${TAX_YEAR} 年${city.name}月薪 20,000 元税后到手多少？`,
      a: `按${city.name} ${DATA_YEAR} 年度社保和公积金参考基数（公积金按常见比例 ${housingPct}、暂不计专项附加扣除），月薪 20,000 元每月扣个人五险一金约 ${fmtYuan(r20.socialMonthly)}，全年累计个税约 ${fmtYuan(r20.annualTax)}，全年到手约 ${fmtYuan(r20.netAnnual)}，折合月均到手约 ${fmtYuan(r20.netAvgMonthly)}（1 月到手约 ${fmtYuan(r20.netJan)}，12 月因累计跳档到手约 ${fmtYuan(r20.netDec)}）。若月薪 10,000 元，月均到手约 ${fmtYuan(r10.netAvgMonthly)}。`,
    },
    {
      q: `${DATA_YEAR} 年${city.name}社保缴费基数上下限是多少？`,
      a: `${city.name}社保缴费基数下限为 ${fmtYuan(city.socialMin)}/月、上限为 ${fmtYuan(city.socialMax)}/月。个人缴费比例参考：养老 ${pctLabel(city.pensionRate)}、医疗 ${medText}、失业 ${pctLabel(city.unemploymentRate)}。月薪超过 ${fmtYuan(city.socialMax)} 后，社保个人扣款封顶不再增加。`,
    },
    {
      q: `${DATA_YEAR} 年${city.name}公积金基数上限和缴存比例是多少？`,
      a: `${city.name}住房公积金缴存基数下限为 ${fmtYuan(city.housingMin)}/月、上限为 ${fmtYuan(city.housingMax)}/月，常见个人缴存比例为 ${housingPct}（单位等额配缴，法定区间 5%–12%，具体以用人单位规定为准）。`,
    },
    {
      q: `在${city.name}租房个税专项附加扣除能扣多少？退休计发基数是多少？`,
      a: `${city.name}属于住房租金第 ${city.rentTier} 档城市，符合无房租房条件每月可税前扣除 ${fmtYuan(rent)}（全年 ${fmtYuan(rent * 12)}）。${
        region
          ? `养老金方面，${city.name}适用${region.name}计发基数，最新公布为 ${fmtYuan(region.base.value)}/月（${region.base.year} 年度）。`
          : ""
      }`,
    },
  ];
}

/** 挑选 6 个关联城市做内链（优先同省其他热门城，再补一线/热门城） */
export function peerCities(city: CityPreset, limit = 6): CityPreset[] {
  const sameProvince = FEATURED_CITIES.filter((c) => c.id !== city.id && c.provinceId === city.provinceId);
  const others = FEATURED_CITIES.filter((c) => c.id !== city.id && c.provinceId !== city.provinceId);
  return [...sameProvince, ...others].slice(0, limit);
}

/** 全部真实城市（排除通用占位 other），用于 /social-base 总表 */
export const ALL_REAL_CITIES: CityPreset[] = CITY_PRESETS.filter((c) => c.id !== "other");
