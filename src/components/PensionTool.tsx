"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MONTH_NAMES, getCity, sadMonthly } from "@/lib/tax";
import {
  FLEX_MAX_RATIO,
  FLEX_MIN_RATIO,
  PENSION_REGIONS,
  baseFromGross,
  baseFromNet,
  baseFromPensionDeduction,
  estimatePension,
  fmtAgeYM,
  pensionScenarios,
  regionForCity,
  type PastRecord,
  type PensionCategory,
  type RegionPension,
} from "@/lib/pension";
import { scrollToEl } from "@/lib/scroll";
import { fmtMoney } from "@/lib/format";
import { SITE } from "@/lib/share";
import { ASSUMPTION_PRESETS, DEFAULT_WAGE_GROWTH, MAX_RECORDS, buildPensionShareUrl, usePension, type AssumptionPreset, type FlexTier, type PensionMode } from "@/lib/pensionStore";
import { useClientToday } from "@/lib/clientStore";
import { Button, Card, CopyButton, Details, Field, Hint, MobileBar, MonthSelect, NumberInput, Segmented, Select, Stat } from "./ui";
import { AnimatedMoney } from "./AnimatedMoney";
import { SplitBar } from "./SplitBar";
import { CityPicker } from "./CityPicker";
import { ExampleBadge } from "./ExampleHint";
import { ScenarioChart, type ScenarioMode } from "./ScenarioChart";
import { ShareModal } from "./ShareModal";

/** 窄屏时选项会折成两行：<wbr> 标出能断开的位置，不在词中间断 */
const MODES: { value: PensionMode; label: ReactNode }[] = [
  { value: "gross", label: <>按<wbr />税前工资</> },
  { value: "net", label: <>税前 + 到手<wbr />反推</> },
  { value: "pension", label: <>按工资条<wbr />养老扣款</> },
];

const CATEGORIES: { value: PensionCategory; label: ReactNode }[] = [
  { value: "male", label: "男" },
  { value: "female55", label: <>女 · 原 55 岁<span className="hidden min-[400px]:inline">退休</span></> },
  { value: "female50", label: <>女 · 原 50 岁<span className="hidden min-[400px]:inline">退休</span></> },
];

const BIRTH_YEARS = Array.from({ length: 2010 - 1950 + 1 }, (_, i) => 2010 - i);

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/** 比例（小数）→ 输入框里的百分数，保留两位小数以内 */
function toPct(r: number): number {
  return Math.round(r * 10000) / 100;
}

function pctText(r: number): string {
  return `${toPct(r)}%`;
}

/** 月数 → "X 年 Y 个月" */
function fmtYM(months: number): string {
  const m = Math.max(0, Math.round(months));
  const y = Math.floor(m / 12);
  const r = m % 12;
  if (y === 0) return `${r} 个月`;
  return r ? `${y} 年 ${r} 个月` : `${y} 年`;
}

const fmtAge = fmtAgeYM;

function signed(n: number): string {
  if (Math.abs(n) < 0.5) return "—";
  return `${n > 0 ? "+" : "−"}${fmtMoney(Math.abs(n))}`;
}

function DangerNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-danger-text">
      <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-danger-text" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{value}</div>
    </div>
  );
}

function Row({ label, value, sub }: { label: ReactNode; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <div className="min-w-0">
        <div className="text-sm text-ink">{label}</div>
        {sub && <div className="mt-0.5 text-xs leading-relaxed text-muted">{sub}</div>}
      </div>
      <div className="shrink-0 text-sm font-semibold tabular-nums text-ink">{value}</div>
    </div>
  );
}

/** 地区表一行的列：手机 = 名字 | 合计（两行），sm 起 = 名字 | 计发基数 | 指数 | 合计 | 差额 */
const REGION_GRID = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 sm:gap-x-2 sm:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(4.5rem,1fr))]";

const CATEGORY_NAME: Record<PensionCategory, string> = { male: "男", female55: "女（原 55 岁退休）", female50: "女（原 50 岁退休）" };

export function PensionTool() {
  const { input, patch, patchRecord, addRecord, removeRecord, deductions, fromShare } = usePension();
  const clientToday = useClientToday();
  const today = { year: clientToday.year, month: clientToday.month };
  const [scenarioMode, setScenarioMode] = useState<ScenarioMode>("flex");
  const [showAllRegions, setShowAllRegions] = useState(false);
  const [exactMode, setExactMode] = useState(false);
  // 若用户已填个人账户金额 / 多参保地 / 非税前模式 / 视同缴费 / 停缴年龄 / 自定义假设，自动展示精确模式
  const hasExactData =
    input.mode !== "gross" ||
    input.records.length > 1 ||
    input.records.some((r) => r.amount > 0 || r.lastYear !== undefined) ||
    input.deemedYears > 0 ||
    input.stopAge !== undefined ||
    input.preset === "custom" ||
    input.salaryGrowth !== undefined;
  const showExact = exactMode || hasExactData;
  // city = 工作城市（现在缴社保的地方），receiveCity = 退休城市
  const city = getCity(input.cityId);
  const receiveCity = getCity(input.receiveCityId);
  const sad = sadMonthly(deductions);

  const receiveRegion = regionForCity(receiveCity.id, receiveCity.provinceId);
  const insuredRegion = regionForCity(city.id, city.provinceId);

  // ---- 当前缴费基数 ----
  const baseInfo = (() => {
    const fallback = baseFromGross(input.gross, city);
    if (input.mode === "gross") {
      return { raw: input.gross, ready: input.gross > 0, filled: input.gross > 0, failNote: "" };
    }
    if (input.mode === "pension") {
      const x = input.pensionDeduction ?? 0;
      return { raw: x > 0 ? baseFromPensionDeduction(x) : fallback, ready: x > 0, filled: x > 0, failNote: "" };
    }
    const net = input.net ?? 0;
    if (net <= 0 || input.gross <= 0) return { raw: fallback, ready: false, filled: false, failNote: "" };
    const r = baseFromNet({ gross: input.gross, net, month: input.netMonth, city, housingRate: input.housingRate, sadMonthly: sad });
    return { raw: r.base, ready: r.ok, filled: true, failNote: r.ok ? "" : r.note };
  })();

  const clampedBase = clamp(baseInfo.raw, city.socialMin, city.socialMax);
  const boundNote = baseInfo.raw > city.socialMax + 0.5 ? "已按上限" : baseInfo.raw < city.socialMin - 0.5 ? "已按下限" : "";
  const socialAvg = city.socialMax / 3;
  const grossBase = baseFromGross(input.gross, city);
  const lowBase = input.mode === "net" && baseInfo.ready && grossBase > 0 && clampedBase < grossBase * 0.8;

  // ---- 引擎 ----
  const wageGrowth = input.wageGrowth ?? receiveRegion?.growth ?? DEFAULT_WAGE_GROWTH;
  const salaryGrowth = input.salaryGrowth ?? wageGrowth;
  const regions = input.wageGrowth === undefined ? PENSION_REGIONS : PENSION_REGIONS.map((r) => ({ ...r, growth: input.wageGrowth }));
  const pastRecords: PastRecord[] = input.records.map((r) => {
    const c = getCity(r.cityId);
    const reg = regionForCity(c.id, c.provinceId);
    const hasLast = r.lastYear !== undefined && r.lastYear >= 1980 && r.lastMonth !== undefined;
    return {
      region: reg ? regions.find((x) => x.id === reg.id) : undefined,
      city: c,
      months: r.months,
      amount: r.amount,
      lastYM: hasLast ? { year: r.lastYear!, month: r.lastMonth! } : undefined,
    };
  });
  const engineInput = {
    birthYear: input.birthYear,
    birthMonth: input.birthMonth,
    category: input.category,
    city,
    currentBase: baseInfo.raw,
    today,
    records: pastRecords,
    deemedYears: input.deemedYears,
    stopAge: input.stopAge && input.stopAge > 0 ? clamp(input.stopAge, 18, 70) : undefined,
    flex: input.flexOn ? { baseRatio: clamp(input.flexRatio, FLEX_MIN_RATIO, FLEX_MAX_RATIO) } : undefined,
    wageGrowth,
    salaryGrowth,
    accountRate: input.accountRate,
    inflation: input.inflation,
    transitionCoef: input.transitionCoef,
    homeRegion: insuredRegion ? regions.find((r) => r.id === insuredRegion.id) : undefined,
  };
  const result = estimatePension(engineInput, regions);
  const scenarios = pensionScenarios(engineInput, regions, receiveRegion?.id);

  /** 同样的输入，按保守 / 乐观两档假设各算一遍，给出估算区间（同一口径：退休时每月实发） */
  const presetTotal = (key: "conservative" | "optimistic") => {
    const p = ASSUMPTION_PRESETS[key];
    const rs = PENSION_REGIONS.map((r) => ({ ...r, growth: p.wageGrowth }));
    const recs = pastRecords.map((r) => ({ ...r, region: r.region ? rs.find((x) => x.id === r.region!.id) : undefined }));
    const res = estimatePension(
      {
        ...engineInput,
        records: recs,
        wageGrowth: p.wageGrowth,
        salaryGrowth: input.salaryGrowth ?? p.wageGrowth,
        accountRate: p.accountRate,
        inflation: p.inflation,
        homeRegion: insuredRegion ? rs.find((r) => r.id === insuredRegion.id) : undefined,
      },
      rs,
    );
    return res.byRegion.find((r) => r.region.id === receiveRegion?.id)?.total ?? res.byRegion[Math.floor(res.byRegion.length / 2)]?.total;
  };
  const rangeLow = presetTotal("conservative");
  const rangeHigh = presetTotal("optimistic");

  const rows = result.byRegion;
  const median: RegionPension | undefined = rows[Math.floor(rows.length / 2)];
  const refRow: RegionPension | undefined = rows.find((r) => r.region.id === receiveRegion?.id) ?? median;
  const fallbackRegion = !receiveRegion;
  const top = rows[0];
  const bottom = rows[rows.length - 1];

  const ret = result.retirement;
  const retireIdx = ret.year * 12 + (ret.month - 1);
  const todayIdx = today.year * 12 + (today.month - 1);
  const alreadyRetired = retireIdx <= todayIdx;
  const effectiveMonths = result.totalMonths + input.deemedYears * 12;
  const regionYears = Array.from(new Set(PENSION_REGIONS.map((r) => r.base.year))).sort();
  const yearText = regionYears.length > 1 ? `${regionYears[0]}–${regionYears[regionYears.length - 1]}` : `${regionYears[0] ?? ""}`;

  const receiveLabel = receiveRegion
    ? receiveRegion.name === receiveCity.name
      ? receiveCity.name
      : `${receiveCity.name}（按${receiveRegion.name}计发基数）`
    : receiveCity.name;

  // ---- 页面交互：结果可见性 / 分享 ----
  const inputsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [resultsVisible, setResultsVisible] = useState(false);
  const [showShare, setShowShare] = useState(false);

  useEffect(() => {
    const el = resultsRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([entry]) => setResultsVisible(entry.isIntersecting), { threshold: 0.05 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // 右栏 lg 起 sticky：比视口矮就贴顶；比视口高就让它的底边贴视口底，滚动时先看完底部再固定，不会有一截永远够不着
  useEffect(() => {
    const el = resultsRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const h = el.getBoundingClientRect().height;
      el.style.top = `${Math.min(24, window.innerHeight - h - 24)}px`;
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const dateText = clientToday.dateText;
  const host = new URL(SITE).host;

  const scrollToResults = () => scrollToEl(resultsRef.current);
  const scrollToInputs = () => scrollToEl(inputsRef.current);
  const showBar = !showShare;

  const retireText = `${ret.year} 年 ${ret.month} 月`;

  /** 页头小字链接：滚到文章里的「待遇领取地怎么定」 */
  const openReceiveRules = () => {
    scrollToEl(document.getElementById("receive-rules"), "start");
  };

  /** 「哪年退休，每月领多少」的图 + 结论：页面和分享弹层用同一份 */
  const scenarioBody = (staticMode: boolean) => (
    <ScenarioChart
      key={scenarioMode}
      points={scenarioMode === "flex" ? scenarios.flex : scenarios.stop}
      mode={scenarioMode}
      statutoryAge={fmtAge(result.statutory.ageYears, result.statutory.ageMonths)}
      cityName={city.name}
      staticMode={staticMode}
    />
  );

  /** 提前停缴视图：停缴后不再交 / 按灵活就业续交，以及续交基数档次 */
  const flexBaseNow = clamp(socialAvg * clamp(input.flexRatio, FLEX_MIN_RATIO, FLEX_MAX_RATIO), city.socialMin, city.socialMax);
  const flexControls = (
    <div className="mb-4 space-y-2.5">
      <Segmented
        label="停缴之后"
        value={input.flexOn ? "flex" : "none"}
        options={[
          { value: "none", label: "停缴后不再交" },
          { value: "flex", label: "按灵活就业续交" },
        ]}
        onChange={(v) => patch({ flexOn: v === "flex" })}
      />
      {input.flexOn && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted">续交基数（占{city.name}社平的比例，在 60%–300% 之间自选）</p>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="续交基数档次"
              value={input.flexTier}
              options={[
                { value: "min" as FlexTier, label: "最低 60%" },
                { value: "avg" as FlexTier, label: "按社平 100%" },
                { value: "custom" as FlexTier, label: "自定义" },
              ]}
              onChange={(flexTier) => patch({ flexTier })}
            />
            {input.flexTier === "custom" && (
              <div className="w-28">
                <NumberInput value={toPct(input.flexRatio)} onChange={(v) => patch({ flexRatio: v / 100 })} min={60} max={300} step={10} suffix="%" ariaLabel="续交基数占社平的比例" />
              </div>
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted">
            {city.name}今年社平约 {fmtMoney(socialAvg)}，按 {pctText(clamp(input.flexRatio, FLEX_MIN_RATIO, FLEX_MAX_RATIO))} 缴，基数约 {fmtMoney(flexBaseNow)}。费率 20% 全部自付，其中 8% 记入个人账户、12% 进统筹。
          </p>
        </div>
      )}
    </div>
  );

  /** 头条 + 拆分 + 校验：页面和分享弹层用同一份 */
  const summaryBody = (
    <div className="space-y-4">
      <div className="rounded-xl bg-ink px-5 py-4 text-white">
        <div className="text-xs text-white/70">退休第一个月，每月实发约</div>
        <div className="mt-1 text-4xl font-semibold tabular-nums">{refRow ? <AnimatedMoney value={refRow.total} onDark /> : "—"}</div>
        {refRow && (
          <SplitBar
            className="mt-3"
            onDark
            segments={[
              { key: "basic", label: refRow.transitional > 0 ? "基础+过渡性" : "基础养老金", value: refRow.basic + refRow.transitional, color: "var(--accent)" },
              { key: "personal", label: "个人账户", value: refRow.personal, color: "var(--series-social)" },
            ]}
          />
        )}
        <div className="mt-2 space-y-1 text-xs leading-relaxed tabular-nums text-white/70">
          {refRow && (
            <p>
              购买力相当于今天的 {fmtMoney(refRow.totalToday)}（按每年物价涨 {pctText(input.inflation)} 换算）
              {refRow.replacement > 0 && ` · 约为退休前缴费基数的 ${Math.round(refRow.replacement * 100)}%`}
            </p>
          )}
          {rangeLow !== undefined && rangeHigh !== undefined && !alreadyRetired && (
            <p>
              按保守～乐观假设，退休时每月约 {fmtMoney(Math.min(rangeLow, rangeHigh))} ～ {fmtMoney(Math.max(rangeLow, rangeHigh))}
            </p>
          )}
          {result.flexCost && engineInput.stopAge !== undefined && <p>按 {engineInput.stopAge} 岁停缴后灵活就业续交估算</p>}
          <p>
            {alreadyRetired ? "已到法定退休年龄" : `${retireText}起领`}，
            {fallbackRegion ? "暂无该地区计发基数，按全国平均估算" : `在 ${receiveLabel} 领`}
          </p>
        </div>
      </div>

      {refRow && (
        <div className="@container">
          <div
            className={`grid divide-y divide-line rounded-xl border border-line sm:divide-x sm:divide-y-0 ${refRow.transitional > 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
          >
            <Stat label="基础养老金" value={<AnimatedMoney value={refRow.basic} />} sub={`按退休时当地平均工资 ${fmtMoney(refRow.baseAtRetirement)}（计发基数）`} />
            <Stat label="个人账户养老金" value={<AnimatedMoney value={refRow.personal} />} sub={`余额 ÷ ${result.annuityMonths} 个月`} />
            {refRow.transitional > 0 && <Stat label="过渡性养老金" value={<AnimatedMoney value={refRow.transitional} />} sub={`视同缴费 ${input.deemedYears} 年`} />}
          </div>
          <div className="mt-3 grid grid-cols-2 rounded-xl border border-line sm:grid-cols-4 sm:divide-x sm:divide-line">
            <Fact label="缴费年限" value={fmtYM(result.years * 12)} />
            <Fact label={refRow.index !== result.avgIndex ? "平均缴费指数（按退休城市折算）" : "平均缴费指数"} value={refRow.index.toFixed(2)} />
            <Fact label="退休时账户余额" value={fmtMoney(result.accountAtRetirement)} />
            <Fact label="计发月数" value={`${result.annuityMonths} 个月`} />
          </div>
        </div>
      )}

      {alreadyRetired && (
        <Hint>按出生年月，你已到法定退休年龄（{retireText}）。下面按「现在起不再缴费」估算，具体待遇以社保经办机构核定为准。</Hint>
      )}

      {!result.meetsMinimum ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm leading-relaxed text-danger-text">
          <b className="font-semibold">缴费年限不够：</b>按现在的计划只缴 {fmtYM(effectiveMonths)}，{ret.year} 年退休最低要 {fmtYM(result.minMonths)}，差{" "}
          {fmtYM(result.shortfallMonths)}——不补足就领不了按月发放的基本养老金。可以延长缴费，或咨询当地能否补缴。
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-muted">缴费年限满足 {ret.year} 年退休的最低要求（{fmtYM(result.minMonths)}）。</p>
      )}
    </div>
  );

  /** 地区对比表：收起 = 前 5 + 你的退休城市 + 你的工作城市 + 最后 3；展开 = 全部（lg 起分两列） */
  const refId = refRow?.region.id;
  const pick = new Set<number>();
  rows.forEach((r, i) => {
    if (i < 5 || i >= rows.length - 3 || r.region.id === refId || r.region.id === insuredRegion?.id) pick.add(i);
  });
  const collapsedAvailable = pick.size < rows.length;
  type TableItem = { kind: "row"; row: RegionPension } | { kind: "gap"; n: number };
  const collapsedItems: TableItem[] = [];
  {
    let prev = -1;
    [...pick].sort((x, y) => x - y).forEach((i) => {
      if (i - prev > 1) collapsedItems.push({ kind: "gap", n: i - prev - 1 });
      collapsedItems.push({ kind: "row", row: rows[i] });
      prev = i;
    });
  }
  const diffLabel = fallbackRegion ? "中位数" : "你的退休城市";

  const regionHeader = (hiddenBelowLg = false) => (
    <div role="row" className={`${REGION_GRID} border-b border-line py-2 text-xs text-muted ${hiddenBelowLg ? "max-lg:hidden" : ""}`}>
      <div role="columnheader" className="min-w-0 font-medium">
        退休城市<span className="sm:hidden">（平均工资 · 折算指数）</span>
      </div>
      <div role="columnheader" className="hidden whitespace-nowrap text-right font-medium sm:block">平均工资（计发基数）</div>
      <div role="columnheader" className="hidden text-right font-medium sm:block">折算指数</div>
      <div role="columnheader" className="text-right font-medium">
        每月合计<span className="sm:hidden"> / 差额</span>
      </div>
      <div role="columnheader" className="hidden text-right font-medium sm:block">
        差额
      </div>
    </div>
  );

  const regionRow = (r: RegionPension) => {
    const isRef = r.region.id === refId;
    const insured = r.region.id === insuredRegion?.id;
    const diff = refRow ? r.total - refRow.total : 0;
    return (
      <div key={r.region.id} role="row" className={`${REGION_GRID} items-baseline py-2 ${isRef ? "bg-accent/10" : ""}`}>
        <div role="cell" className="flex min-w-0 items-center gap-1 pl-1 max-sm:col-start-1 max-sm:row-start-1 sm:flex-wrap">
          <span className={`truncate sm:whitespace-normal ${isRef ? "font-semibold text-accent-text" : "text-ink"}`}>{r.region.name}</span>
          {isRef && !fallbackRegion && <span className="shrink-0 whitespace-nowrap rounded bg-accent/15 px-1.5 py-0.5 text-[11px] leading-none text-accent-text">退休城市</span>}
          {insured && <span className="shrink-0 whitespace-nowrap rounded bg-paper px-1.5 py-0.5 text-[11px] leading-none text-muted ring-1 ring-line">工作城市</span>}
        </div>
        <div role="cell" className="whitespace-nowrap pl-1 text-xs tabular-nums text-muted max-sm:col-start-1 max-sm:row-start-2 sm:hidden">
          {fmtMoney(r.baseAtRetirement)} · 指数 {r.index.toFixed(2)}
        </div>
        <div role="cell" className="hidden whitespace-nowrap text-right tabular-nums text-muted sm:block">{fmtMoney(r.baseAtRetirement)}</div>
        <div role="cell" className="hidden whitespace-nowrap text-right tabular-nums text-muted sm:block">{r.index.toFixed(2)}</div>
        <div role="cell" className={`whitespace-nowrap text-right font-semibold tabular-nums max-sm:col-start-2 max-sm:row-start-1 ${isRef ? "text-accent-text" : "text-ink"}`}>{fmtMoney(r.total)}</div>
        <div
          role="cell"
          className={`whitespace-nowrap pr-1 text-right text-xs tabular-nums max-sm:col-start-2 max-sm:row-start-2 sm:text-sm ${isRef ? "text-muted" : diff > 0.5 ? "text-good-text" : diff < -0.5 ? "text-danger-text" : "text-muted"}`}
        >
          {isRef && !fallbackRegion ? "—" : signed(diff)}
        </div>
      </div>
    );
  };

  const regionList = (items: TableItem[], hideHeaderBelowLg = false) => (
    <div role="table" aria-label="各地区退休后每月合计" className="min-w-0">
      {regionHeader(hideHeaderBelowLg)}
      <div role="rowgroup" className="divide-y divide-line">
        {items.map((it, i) =>
          it.kind === "row" ? (
            regionRow(it.row)
          ) : (
            <div key={`gap-${i}`} role="row" className="py-1.5 text-center text-xs text-muted">
              … 中间 {it.n} 个地区
            </div>
          ),
        )}
      </div>
    </div>
  );

  const tableBody = (staticMode: boolean) => {
    const expanded = showAllRegions && !staticMode;
    const allItems: TableItem[] = rows.map((row) => ({ kind: "row", row }));
    const half = Math.ceil(allItems.length / 2);
    return (
      <div>
        {top && bottom && top !== bottom && (
          <p className="mb-3 text-sm leading-relaxed text-ink">
            同样的缴费记录，在 <b className="font-semibold">{top.region.name}</b> 领比在 <b className="font-semibold">{bottom.region.name}</b> 每月多{" "}
            <b className="font-semibold tabular-nums">{fmtMoney(top.total - bottom.total)}</b>。
          </p>
        )}
        {expanded ? (
          <div className="grid gap-x-10 lg:grid-cols-2">
            {regionList(allItems.slice(0, half))}
            <div className="max-lg:border-t max-lg:border-line">{regionList(allItems.slice(half), true)}</div>
          </div>
        ) : (
          regionList(collapsedAvailable ? collapsedItems : allItems)
        )}
        {staticMode && collapsedAvailable && <p className="mt-2 text-xs text-muted">仅列出部分地区，完整列表见网页：{host}</p>}
        {!staticMode && collapsedAvailable && (
          <div className="mt-3">
            <Button onClick={() => setShowAllRegions((v) => !v)}>{showAllRegions ? "收起" : `展开全部 ${rows.length} 个地区`}</Button>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">差额 = 相比{diffLabel}每月多（少）多少。</p>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          假设：社平 / 计发基数年增长 {pctText(wageGrowth)}，本人工资年增长 {pctText(salaryGrowth)}，个人账户记账利率 {pctText(input.accountRate)}，通胀{" "}
          {pctText(input.inflation)}。计发基数取各省最新公布值（{yearText} 年度），退休时的值按增长率外推；过渡性养老金系数 {pctText(input.transitionCoef)}。估算仅供参考，以社保经办机构核定为准。
        </p>
      </div>
    );
  };

  return (
    <div className={`app-root mx-auto max-w-6xl px-4 pt-4 sm:px-6 pb-10`}>
      {fromShare && (
        <p className="mb-4 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm leading-relaxed text-ink">已按分享的数字预填，改成你自己的即可。</p>
      )}

      {showShare && (
        <ShareModal
          title="养老金预估"
          subtitle={`${input.birthYear} 年 ${input.birthMonth} 月出生 · ${CATEGORY_NAME[input.category]} · ${city.name}工作 · ${receiveLabel}退休`}
          shareUrl={buildPensionShareUrl(input)}
          fileName={`养老金预估-${dateText}.png`}
          ctaLabel="算你自己的"
          onClose={() => setShowShare(false)}
        >
          <section className="report-section rounded-2xl border border-line bg-white p-5">{summaryBody}</section>
          <section className="report-section rounded-2xl border border-line bg-white p-5">
            <h2 className="text-base font-semibold text-ink">哪年退休，每月领多少</h2>
            <p className="mb-3 mt-0.5 text-xs leading-relaxed text-muted">{scenarioMode === "flex" ? "法定退休年龄前后各 3 年，退休时每月实发" : input.flexOn ? "不同年龄停缴后按灵活就业续交、按法定年龄退休，退休时每月实发" : "不同年龄停缴、按法定年龄退休，退休时每月实发"}</p>
            {scenarioBody(true)}
          </section>
          <section className="report-section rounded-2xl border border-line bg-white p-5">
            <h2 className="text-base font-semibold text-ink">换个地方退休，每月差多少</h2>
            <p className="mb-3 mt-0.5 text-xs leading-relaxed text-muted">缴费记录不变，只换待遇领取地</p>
            {tableBody(true)}
          </section>
        </ShareModal>
      )}

      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-end">
          <Field label="工作城市" className="min-w-0">
            <CityPicker value={input.cityId} onChange={(id) => patch({ cityId: id })} className="w-full sm:w-36" ariaLabel="工作城市" />
          </Field>
          <Field label="退休城市" className="min-w-0">
            <CityPicker value={input.receiveCityId} onChange={(id) => patch({ receiveCityId: id })} className="w-full sm:w-36" ariaLabel="退休城市" />
          </Field>
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <button type="button" className="text-xs text-accent-text hover:underline" onClick={openReceiveRules}>
            {fallbackRegion ? `暂按全国均估算 · 领取地规则 ›` : `领取地规则 ›`}
          </button>
          <div className="flex items-center gap-1.5">
            <CopyButton text={() => buildPensionShareUrl(input)} className="h-9" />
            <Button variant="primary" className="h-9" onClick={() => setShowShare(true)}>
              分享报告
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        {/* 输入 */}
        <div className="min-w-0 space-y-3 lg:self-start" ref={inputsRef}>
          <div className="flex items-center justify-between gap-2">
            <Segmented
              label="测算精度"
              value={showExact ? "exact" : "quick"}
              options={[
                { value: "quick", label: "快速估" },
                { value: "exact", label: "社保 App 精确算" },
              ]}
              onChange={(v) => setExactMode(v === "exact")}
            />
            {showExact && !hasExactData && (
              <span className="text-xs text-muted">填社保 App 记录更准</span>
            )}
          </div>

          {!showExact ? (
            <Card tone="input" className="space-y-4 p-4!">
              <div className="grid grid-cols-2 gap-3">
                <Field label="出生年">
                  <Select value={input.birthYear} onChange={(e) => patch({ birthYear: Number(e.target.value) })}>
                    {BIRTH_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y} 年
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="出生月">
                  <MonthSelect value={input.birthMonth} onChange={(birthMonth) => patch({ birthMonth })} />
                </Field>
              </div>
              <Segmented label="退休类别" value={input.category} options={CATEGORIES} onChange={(category) => patch({ category })} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="税前月薪">
                  <NumberInput value={input.gross} onChange={(gross) => patch({ gross })} prefix="¥" step={1000} />
                </Field>
                <Field label="过去已缴年数" hint="可选，从开始工作算">
                  <NumberInput
                    value={Math.round((input.records[0]?.months ?? 0) / 12)}
                    onChange={(years) => {
                      const first = input.records[0];
                      if (first) patchRecord(first.id, { months: Math.max(0, Math.min(50, Math.round(years))) * 12 });
                    }}
                    suffix="年"
                    max={50}
                    step={1}
                  />
                </Field>
              </div>
              <div className="space-y-1.5 border-t border-line pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-muted">估算假设</span>
                  <Segmented
                    label="估算假设"
                    value={input.preset}
                    onChange={(preset: AssumptionPreset) => {
                      if (preset === "custom") return patch({ preset });
                      const p = ASSUMPTION_PRESETS[preset];
                      patch({ preset, wageGrowth: p.wageGrowth, accountRate: p.accountRate, inflation: p.inflation });
                    }}
                    options={[
                      { value: "conservative", label: "保守" },
                      { value: "neutral", label: "中性" },
                      { value: "optimistic", label: "乐观" },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs tabular-nums text-muted">
                  <span>
                    法定退休 <b className="font-medium text-ink">{retireText}</b>（{fmtAge(ret.ageYears, ret.ageMonths)}）
                  </span>
                  <span>
                    基数 <b className="font-medium text-ink">{fmtMoney(clampedBase)}</b> · 指数 {result.currentIndex.toFixed(2)}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-2.5 text-xs">
                <span className="text-muted">查到个人账户余额或多个参保地？</span>
                <button type="button" onClick={() => setExactMode(true)} className="font-medium text-accent-text hover:underline">
                  精确填写 ›
                </button>
              </div>
            </Card>
          ) : (
            <>
              <Card tone="input" title="你">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="出生年">
                    <Select value={input.birthYear} onChange={(e) => patch({ birthYear: Number(e.target.value) })}>
                      {BIRTH_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y} 年
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="出生月">
                    <MonthSelect value={input.birthMonth} onChange={(birthMonth) => patch({ birthMonth })} />
                  </Field>
                </div>
                <div className="mt-3">
                  <Segmented label="退休类别" value={input.category} options={CATEGORIES} onChange={(category) => patch({ category })} />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink">
                  法定退休：<b className="font-semibold tabular-nums">{retireText}</b>，
                  <span className="tabular-nums">{fmtAge(ret.ageYears, ret.ageMonths)}</span>
                  <span className="text-muted">（{ret.delayMonths > 0 ? `延迟 ${ret.delayMonths} 个月` : "不延迟"}）</span>
                </p>
              </Card>

              <Card tone="input" title="现在怎么缴">
                <Segmented label="缴费基数的来源" value={input.mode} options={MODES} onChange={(mode) => patch({ mode })} />
                <p className="mt-2 text-xs text-muted">
                  {city.name}上下限 {fmtMoney(city.socialMin)}–{fmtMoney(city.socialMax)}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                  {input.mode !== "pension" && (
                    <Field label="税前月薪">
                      <NumberInput value={input.gross} onChange={(gross) => patch({ gross })} prefix="¥" step={1000} />
                    </Field>
                  )}
                  {input.mode === "net" && (
                    <>
                      <Field label="某月到手" hint="普通月份实收">
                        <NumberInput value={input.net} placeholder="必填" prefix="¥" step={500} onChange={(net) => patch({ net })} />
                      </Field>
                      <Field label="到手是几月">
                        <MonthSelect value={input.netMonth} onChange={(netMonth) => patch({ netMonth })} />
                      </Field>
                      <Field label="公积金比例" hint={`${city.name}常见 ${pctText(city.housingRateDefault)}`}>
                        <NumberInput value={toPct(input.housingRate)} onChange={(v) => patch({ housingRate: v / 100 })} max={20} suffix="%" step={1} />
                      </Field>
                    </>
                  )}
                  {input.mode === "pension" && (
                    <Field label="养老个人扣款" hint="工资条养老项 ÷ 8%">
                      <NumberInput
                        value={input.pensionDeduction}
                        placeholder="必填"
                        prefix="¥"
                        step={100}
                        onChange={(v) => patch({ pensionDeduction: v })}
                      />
                    </Field>
                  )}
                </div>

                <div className="mt-3 divide-y divide-line rounded-xl border border-line px-3">
                  <Row
                    label="当前缴费基数"
                    value={
                      <>
                        {fmtMoney(clampedBase)}
                        {boundNote && <span className="ml-1.5 text-xs font-normal text-muted">{boundNote}</span>}
                      </>
                    }
                  />
                  <Row label="当前缴费指数" sub={`社平约 ${fmtMoney(socialAvg)}`} value={result.currentIndex.toFixed(2)} />
                </div>
                {!baseInfo.filled && (
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    {input.mode === "net" ? "还没填税前 / 到手，" : input.mode === "pension" ? "还没填养老扣款，" : "还没填税前月薪，"}先按税前估算。
                  </p>
                )}
                {baseInfo.failNote && <div className="mt-2"><DangerNote>反推没成功：{baseInfo.failNote}。先按税前估算。</DangerNote></div>}
                {lowBase && (
                  <div className="mt-2">
                    <DangerNote>公司疑似按较低基数缴社保（反推基数 {fmtMoney(clampedBase)}，税前 {fmtMoney(input.gross)}），会直接拉低养老金。</DangerNote>
                  </div>
                )}
              </Card>

              <Card
                tone="input"
                title="过去怎么缴"
                action={
                  <a href="#pension-lookup" className="text-xs text-accent-text hover:underline">
                    去哪查记录？
                  </a>
                }
              >
                <div className="space-y-3">
                  {input.records.map((r, i) => {
                    const res = result.records[i];
                    const rc = getCity(r.cityId);
                    const filled = r.months > 0 && r.amount > 0;
                    return (
                      <div key={r.id} className="rounded-xl bg-paper/70 p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-muted">参保地 {i + 1}</span>
                          {input.records.length > 1 && (
                            <Button variant="danger" className="h-7 px-2 text-xs" onClick={() => removeRecord(r.id)}>
                              删除
                            </Button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <Field label="参保地" className="col-span-2">
                            <CityPicker value={r.cityId} onChange={(id) => patchRecord(r.id, { cityId: id })} ariaLabel={`参保地 ${i + 1}`} />
                          </Field>
                          <Field label="缴费月数">
                            <NumberInput value={r.months} onChange={(months) => patchRecord(r.id, { months })} suffix="月" max={720} step={12} ariaLabel={`参保地 ${i + 1} 缴费月数`} />
                          </Field>
                          <Field label="个人账户金额">
                            <NumberInput value={r.amount} onChange={(amount) => patchRecord(r.id, { amount })} prefix="¥" step={10000} ariaLabel={`参保地 ${i + 1} 个人账户金额`} />
                          </Field>
                          <Field label="最后缴费年月（留空 = 至今）" className="col-span-2">
                            <div className="grid grid-cols-2 gap-2">
                              <NumberInput
                                value={r.lastYear}
                                placeholder="如 2024"
                                suffix="年"
                                min={1980}
                                max={2100}
                                step={1}
                                onChange={(v) => patchRecord(r.id, { lastYear: v > 0 ? v : undefined })}
                                ariaLabel={`参保地 ${i + 1} 最后缴费年`}
                              />
                              <Select
                                value={r.lastMonth ?? ""}
                                onChange={(e) => patchRecord(r.id, { lastMonth: e.target.value ? Number(e.target.value) : undefined })}
                                aria-label={`参保地 ${i + 1} 最后缴费月`}
                              >
                                <option value="">月</option>
                                {MONTH_NAMES.map((n, mi) => (
                                  <option key={mi} value={mi + 1}>
                                    {n}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          </Field>
                        </div>
                        {filled && res?.base !== undefined && (
                          <p className="mt-2 text-xs tabular-nums text-muted">
                            反推基数约 {fmtMoney(res.base)}，指数 {res.index.toFixed(2)}（相对{rc.name}）
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {input.records.length < MAX_RECORDS && <Button onClick={addRecord}>＋ 加一个参保地</Button>}
                  <a href="#pension-parts" className="text-xs text-accent-text hover:underline">
                    个人账户与统筹的区别 ›
                  </a>
                </div>
                <div className="mt-3">
                  <Details summary="视同缴费年限（1990 年代工龄）" open={input.deemedYears > 0}>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="视同缴费年限">
                        <NumberInput value={input.deemedYears} onChange={(deemedYears) => patch({ deemedYears })} suffix="年" max={40} step={1} />
                      </Field>
                      <Field label="过渡系数" hint="默认 1.2%">
                        <NumberInput value={toPct(input.transitionCoef)} onChange={(v) => patch({ transitionCoef: v / 100 })} max={5} suffix="%" step={0.1} />
                      </Field>
                    </div>
                  </Details>
                </div>
              </Card>

              <Card tone="input">
                <div className="mb-3 space-y-1.5">
                  <p className="text-xs font-medium text-muted">估算假设</p>
                  <Segmented
                    label="估算假设"
                    value={input.preset}
                    onChange={(preset: AssumptionPreset) => {
                      if (preset === "custom") return patch({ preset });
                      const p = ASSUMPTION_PRESETS[preset];
                      patch({ preset, wageGrowth: p.wageGrowth, accountRate: p.accountRate, inflation: p.inflation });
                    }}
                    options={[
                      { value: "conservative", label: "保守" },
                      { value: "neutral", label: "中性" },
                      { value: "optimistic", label: "乐观" },
                      ...(input.preset === "custom" ? [{ value: "custom" as const, label: "自定义" }] : []),
                    ]}
                  />
                </div>
                <Details summary="细调假设（停缴年龄、增长率、利率、通胀）">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="缴到多少岁" hint="留空 = 缴到退休">
                      <NumberInput value={input.stopAge} placeholder="缴到退休" suffix="岁" max={70} step={1} onChange={(v) => patch({ stopAge: v > 0 ? v : undefined })} />
                    </Field>
                    <Field label="社平年增长">
                      <NumberInput
                        value={input.wageGrowth === undefined ? undefined : toPct(input.wageGrowth)}
                        placeholder={`默认 ${toPct(receiveRegion?.growth ?? DEFAULT_WAGE_GROWTH)}`}
                        suffix="%"
                        max={20}
                        step={0.5}
                        onChange={(v) => patch({ preset: "custom", wageGrowth: v > 0 ? v / 100 : undefined })}
                      />
                    </Field>
                    <Field label="本人工资增长" hint="留空 = 同社平">
                      <NumberInput
                        value={input.salaryGrowth === undefined ? undefined : toPct(input.salaryGrowth)}
                        placeholder={`默认 ${toPct(wageGrowth)}`}
                        suffix="%"
                        max={20}
                        step={0.5}
                        onChange={(v) => patch({ salaryGrowth: v > 0 ? v / 100 : undefined })}
                      />
                    </Field>
                    <Field label="记账利率">
                      <NumberInput value={toPct(input.accountRate)} suffix="%" max={20} step={0.5} onChange={(v) => patch({ preset: "custom", accountRate: v / 100 })} />
                    </Field>
                    <Field label="物价年涨幅" hint="仅用于折合今天">
                      <NumberInput value={toPct(input.inflation)} suffix="%" max={20} step={0.5} onChange={(v) => patch({ preset: "custom", inflation: v / 100 })} />
                    </Field>
                  </div>
                </Details>
              </Card>
            </>
          )}
        </div>

        {/* 结果 */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" id="results" ref={resultsRef}>
          <Card
            title={
              <span className="inline-flex items-center gap-2">
                养老金预估
                <ExampleBadge storageKeys={["cn-tax-pension-v1", "cn-tax-profile-v1"]} enabled={!fromShare} />
              </span>
            }
            action={
              <a href="#pension-parts" className="text-xs text-accent-text hover:underline">
                计算口径 ›
              </a>
            }
          >
            {summaryBody}
          </Card>

          <Card
            title="哪年退休，每月领多少"
            subtitle="同一份缴费记录，换个退休年龄或停缴年龄，退休时每月实发差多少"
            action={
              <Segmented
                label="情景类型"
                value={scenarioMode}
                options={[
                  { value: "flex" as ScenarioMode, label: "弹性退休" },
                  { value: "stop" as ScenarioMode, label: "提前停缴" },
                ]}
                onChange={setScenarioMode}
              />
            }
          >
            {scenarioMode === "stop" && flexControls}
            {scenarioBody(false)}
          </Card>

        </div>
      </div>

      <Card
        title="换个地方退休，每月差多少"
        subtitle="缴费记录不变，只换退休城市（按每月合计从高到低）"
        action={
          <div className="flex items-center gap-3 text-xs">
            <a href="#pension-diff" className="text-accent-text hover:underline">
              为什么差这么多 ›
            </a>
            <a href="#receive-rules" className="text-accent-text hover:underline">
              领取地规则 ›
            </a>
          </div>
        }
        className="mt-5"
      >
        {tableBody(false)}
      </Card>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        数据：计发基数为各省最新公布值（{yearText} 年度）。{city.name}工作 · {CATEGORY_NAME[input.category]} · {input.birthYear} 年 {input.birthMonth} 月出生 · 算你自己的：{host}
      </p>

      <MobileBar show={showBar}>
        <div className="min-w-0">
          <div className="truncate text-xs text-muted">退休时每月实发约</div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            {refRow ? (
              <>
                <span className="text-lg font-semibold tabular-nums text-ink"><AnimatedMoney value={refRow.total} /></span>
                <span className="text-xs tabular-nums text-muted">{alreadyRetired ? "已到退休年龄" : `${retireText}起领`}</span>
              </>
            ) : (
              <span className="text-sm leading-relaxed text-muted">填上缴费记录就能估算</span>
            )}
          </div>
        </div>
        <Button variant="primary" className="h-9 shrink-0" onClick={resultsVisible ? scrollToInputs : scrollToResults}>
          {resultsVisible ? "改输入" : "看结果"}
        </Button>
      </MobileBar>
    </div>
  );
}
