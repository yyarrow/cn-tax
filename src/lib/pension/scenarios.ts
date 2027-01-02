import { estimatePension, type FlexCost, type PensionInput } from "./engine";
import { PENSION_REGIONS, type PensionRegion } from "./params";
import { fmtAgeYM, retireAtAge, statutoryRetirement } from "./retirement";

/** 一个情景点：换一种退休年龄 / 停缴年龄后，在退休城市每月能领多少 */
export interface ScenarioPoint {
  key: string;
  /** "61 岁" / "45 岁停缴" / "缴到退休" */
  label: string;
  /** 弹性退休情景：退休年龄（总月数） */
  ageMonths?: number;
  /** 提前停缴情景：停缴年龄（岁）；缺省 = 缴到退休 */
  stopAge?: number;
  retire: { year: number; month: number };
  basic: number;
  personal: number;
  transitional: number;
  total: number;
  /** 折合今天的钱 */
  totalToday: number;
  meetsMinimum: boolean;
  /** 停缴情景且开了灵活就业续交：这个停缴点续交的花费 */
  flexCost?: FlexCost;
  /** 开了续交时，同一个停缴点「停缴后不再交」的结果，用来算续交多领多少 */
  withoutFlex?: { total: number; meetsMinimum: boolean };
  /** 法定退休年龄 + 缴到退休 */
  isStatutory?: boolean;
  /** 等同于用户当前的方案（图里高亮） */
  isCurrent?: boolean;
}

export interface PensionScenarios {
  flex: ScenarioPoint[];
  stop: ScenarioPoint[];
}

/** 弹性提前 / 延迟退休的累计领取回本测算（按今日购买力 totalToday 对比） */
export interface FlexBreakeven {
  earlierLabel: string;
  earlierAgeMonths: number;
  earlierMonthlyToday: number;
  laterLabel: string;
  laterAgeMonths: number;
  laterMonthlyToday: number;
  /** 早退多领的月数 */
  gapMonths: number;
  /** 早退在晚退起领前先拿到的累计金额（今日购买力） */
  headStartToday: number;
  /** 晚退每月多领的金额（今日购买力） */
  monthlyDiffToday: number;
  /** 晚退起领后追平累计总额所需月数 */
  catchupMonths: number;
  /** 累计领取总额追平时的年龄（总月数） */
  crossoverAgeMonths: number;
  crossoverAgeYears: number;
  crossoverAgeRemMonths: number;
}

/**
 * 计算两个不同退休年龄方案的累计领取回本点（按今日购买力 totalToday 折算）。
 * 任一方案不满足最低缴费年限、年龄相同或晚退未比早退每月多领时返回 undefined。
 */
export function flexBreakeven(a: ScenarioPoint, b: ScenarioPoint): FlexBreakeven | undefined {
  if (!a.meetsMinimum || !b.meetsMinimum) return undefined;
  if (a.ageMonths === undefined || b.ageMonths === undefined || a.ageMonths === b.ageMonths) return undefined;
  const [earlier, later] = a.ageMonths < b.ageMonths ? [a, b] : [b, a];
  const gapMonths = later.ageMonths! - earlier.ageMonths!;
  const monthlyDiffToday = later.totalToday - earlier.totalToday;
  if (gapMonths <= 0 || monthlyDiffToday <= 0.5 || earlier.totalToday <= 0) return undefined;
  const headStartToday = earlier.totalToday * gapMonths;
  const catchupMonths = Math.ceil(headStartToday / monthlyDiffToday);
  const crossoverAgeMonths = later.ageMonths! + catchupMonths;
  return {
    earlierLabel: earlier.label,
    earlierAgeMonths: earlier.ageMonths!,
    earlierMonthlyToday: earlier.totalToday,
    laterLabel: later.label,
    laterAgeMonths: later.ageMonths!,
    laterMonthlyToday: later.totalToday,
    gapMonths,
    headStartToday,
    monthlyDiffToday,
    catchupMonths,
    crossoverAgeMonths,
    crossoverAgeYears: Math.floor(crossoverAgeMonths / 12),
    crossoverAgeRemMonths: crossoverAgeMonths % 12,
  };
}

/** 弹性退休的年龄偏移（月）：法定 −3 年到 +3 年，每年一档 */
const FLEX_OFFSETS = [-36, -24, -12, 0, 12, 24, 36];
/** 停缴情景最多画这么多个停缴点，超过就隔一年取一个 */
const MAX_STOP_POINTS = 16;

function pickRow(rows: ReturnType<typeof estimatePension>["byRegion"], receiveRegionId: string | undefined) {
  // 找不到领取地时用所有地区中位数那一行，和页面现有逻辑一致
  return rows.find((r) => r.region.id === receiveRegionId) ?? rows[Math.floor(rows.length / 2)];
}

/**
 * 两组情景：弹性退休（法定 ±3 年）、提前停缴（停缴年龄从现在到法定退休）。
 * 只算领取地那一行；不改 input 里的其它假设。
 */
export function pensionScenarios(input: PensionInput, regions: PensionRegion[] = PENSION_REGIONS, receiveRegionId?: string): PensionScenarios {
  const found = regions.find((r) => r.id === receiveRegionId);
  // 领取地存在时只算它一个，省掉其余 30 多行；不存在才全算取中位数
  const calc = (patch: Partial<PensionInput>): ScenarioPoint => {
    const r = estimatePension({ ...input, ...patch }, found ? [found] : regions);
    const row = pickRow(r.byRegion, receiveRegionId);
    return {
      key: "",
      label: "",
      retire: { year: r.retirement.year, month: r.retirement.month },
      basic: row?.basic ?? 0,
      personal: row?.personal ?? 0,
      transitional: row?.transitional ?? 0,
      total: row?.total ?? 0,
      totalToday: row?.totalToday ?? 0,
      meetsMinimum: r.meetsMinimum,
      flexCost: r.flexCost,
    };
  };

  const birthIdx = input.birthYear * 12 + (input.birthMonth - 1);
  const todayIdx = input.today.year * 12 + (input.today.month - 1);
  const s = statutoryRetirement(input.birthYear, input.birthMonth, input.category);
  const statutoryTotal = s.ageYears * 12 + s.ageMonths;
  const originalTotal = s.originalAge * 12;

  // ---- 弹性退休 ----
  const flex: ScenarioPoint[] = [];
  for (const off of FLEX_OFFSETS) {
    const ageMonths = statutoryTotal + off;
    if (ageMonths < originalTotal) continue;
    const at = retireAtAge(input.birthYear, input.birthMonth, ageMonths);
    if (at.year * 12 + (at.month - 1) <= todayIdx) continue;
    flex.push({
      ...calc({ retireAgeMonths: ageMonths }),
      key: `flex-${off}`,
      label: ageMonths % 12 === 0 ? `${ageMonths / 12} 岁` : fmtAgeYM(at.ageYears, at.ageMonths),
      ageMonths,
      isStatutory: off === 0,
      isCurrent: off === 0,
    });
  }

  // ---- 提前停缴：停缴年龄从「当前年龄向上取整 + 1」到法定退休年龄（不含） ----
  const ageNow = (todayIdx - birthIdx) / 12;
  const first = Math.ceil(ageNow) + 1;
  const ages: number[] = [];
  for (let a = first; a * 12 < statutoryTotal; a++) ages.push(a);
  const picked = ages.length > MAX_STOP_POINTS ? ages.filter((_, i) => i % 2 === 0) : ages;
  const stop: ScenarioPoint[] = picked.map((a) => {
    const point = calc({ stopAge: a, retireAgeMonths: undefined });
    // 开了续交：每个停缴点都按续交算，再带上「不续交」的对照
    const without = input.flex ? calc({ stopAge: a, retireAgeMonths: undefined, flex: undefined }) : undefined;
    return {
      ...point,
      key: `stop-${a}`,
      label: `${a} 岁停缴`,
      stopAge: a,
      withoutFlex: without ? { total: without.total, meetsMinimum: without.meetsMinimum } : undefined,
      isCurrent: input.stopAge !== undefined && Math.abs(input.stopAge - a) < 1e-9,
    };
  });
  stop.push({
    ...calc({ stopAge: undefined, retireAgeMonths: undefined }),
    key: "stop-none",
    label: "缴到退休",
    isStatutory: true,
    isCurrent: input.stopAge === undefined || input.stopAge * 12 >= statutoryTotal,
  });
  return { flex, stop };
}
