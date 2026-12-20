/**
 * 纳税年度、社保数据年度与年度汇算默认年度。
 *
 * 拆成三个概念的原因：
 * - TAX_YEAR：政策/文案年份（元旦重部署切到下一年，驱动 title 与默认测算年度）；
 * - DATA_YEAR：全国城市社保/公积金参考基数年度（通常每年 7 月调整后更新）；
 * - settlementYearFor(now)：年度汇算在次年 3–6 月办理，1–6 月打开汇算页默认上一年度，7–12 月默认当年。
 */

export const TAX_YEAR = 2026;
export const DATA_YEAR = 2026;
/** 汇算专题页 metadata / Hero 使用的默认汇算年度（2026 H2 – 2027 H1 期间均为 2026） */
export const SETTLEMENT_YEAR = 2026;

/** 当前有效纳税年度（即便元旦尚未重部署，客户端也能自动识别新年份） */
export function activeTaxYear(now: Date = new Date()): number {
  return Math.max(TAX_YEAR, now.getFullYear());
}

/** 汇算清缴页默认年度：1–6 月办理上一年度汇算，7–12 月预估本年度 */
export function settlementYearFor(now: Date = new Date()): number {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  return m <= 6 ? y - 1 : y;
}

/** 年份胶囊可选项：默认给出最近两个年度（2026 / 2027）；若已选中更早年份则保留显示 */
export function yearOptions(selectedYear?: number, now: Date = new Date()): number[] {
  const latest = Math.max(activeTaxYear(now), 2027);
  const base = [latest - 1, latest];
  if (selectedYear !== undefined && Number.isInteger(selectedYear) && selectedYear >= 2019 && !base.includes(selectedYear)) {
    return [...base, selectedYear].sort((a, b) => a - b);
  }
  return base;
}

/** 存档年份是否落后于当前纳税年度（用于首页提示「切换到新年度」） */
export function isStaleTaxYear(savedYear: number, now: Date = new Date()): boolean {
  return savedYear < activeTaxYear(now);
}
