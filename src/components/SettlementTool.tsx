"use client";

import { ExampleBadge } from "./ExampleHint";
import { useEffect, useMemo, useRef, useState } from "react";
import { MONTH_NAMES, SAD_STANDARD, annualOnlyDeductions, annualTax, computeAll, getCity, round2, sadMonthly, sadMonthlySettlementOnly } from "@/lib/tax";
import type { MonthlyDeductionKey, Profile } from "@/lib/tax";
import { currentMonthFor, useProfile } from "@/lib/store";
import { useClientToday } from "@/lib/clientStore";
import { settlementYearFor, yearOptions } from "@/lib/taxYear";
import { scrollToEl } from "@/lib/scroll";
import { fmtMoney } from "@/lib/format";
import { SITE, buildShareUrl } from "@/lib/share";
import { Button, Card, CopyButton, MobileBar, Segmented } from "./ui";
import { AnimatedMoney } from "./AnimatedMoney";
import { CityPicker } from "./CityPicker";
import { ShareModal } from "./ShareModal";
import { Timeline } from "./Timeline";
import { SegmentEditor } from "./SegmentEditor";
import { DeductionsEditor } from "./DeductionsEditor";
import { AdviceList } from "./AdviceList";

/** [1,2,7] → 「1–2 月、7 月」 */
function fmtMonths(months: number[]): string {
  const sorted = [...months].sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(i === j ? `${sorted[i]} 月` : `${sorted[i]}–${sorted[j]} 月`);
    i = j + 1;
  }
  return parts.join("、");
}

/** 两段工作是否有共同月份（多处取薪） */
function overlaps(a: { startMonth: number; endMonth: number }, b: { startMonth: number; endMonth: number }): boolean {
  return a.startMonth <= b.endMonth && b.startMonth <= a.endMonth;
}

/** 退补来源：全部从输入和计算结果机械推导，给出带金额的一句话归因 */
function buildReasons(profile: Profile, result: ReturnType<typeof computeAll>): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  const a = result.annual;
  const d = profile.deductions;
  const segs = [...profile.segments.filter((s) => s.monthlySalary > 0)].sort((x, y) => x.startMonth - y.startMonth);

  // 1. 未在单位预扣的专项附加扣除（汇算补报）
  const settleOnlyMonthly = sadMonthlySettlementOnly(d);
  if (settleOnlyMonthly > 0) {
    const names: string[] = [];
    if (d.settlementOnly?.housing && d.housing !== "none") names.push(d.housing === "rent" ? "租房" : "首套房贷");
    if (d.settlementOnly?.elderly && d.elderly !== "none") names.push("赡养老人");
    if (d.settlementOnly?.children && d.children > 0) names.push("子女教育");
    if (d.settlementOnly?.infants && d.infants > 0) names.push("婴幼儿");
    if (d.settlementOnly?.continuingEducation && d.continuingEducation === "degree") names.push("在职学历");
    const annualAmt = settleOnlyMonthly * 12;
    const saved = round2(annualTax(a.taxable + annualAmt) - annualTax(a.taxable));
    out.push({
      id: "settlement-only",
      text: `未在单位预扣的专项附加（${names.join("、")}，合计 ${fmtMoney(annualAmt)}/年），汇算补报预计可退约 ${fmtMoney(saved)}。`,
    });
  }

  // 2. 只能在汇算扣的年度项目（个人养老金 / 证书 / 大病 / 其他）
  const annualOnly = annualOnlyDeductions(d);
  if (annualOnly.total > 0) {
    const saved = round2(annualTax(a.taxable + annualOnly.total) - annualTax(a.taxable));
    const names: string[] = [];
    if (annualOnly.pension > 0) names.push("个人养老金");
    if (annualOnly.cert > 0) names.push("职业资格证");
    if (annualOnly.illness > 0) names.push("大病医疗");
    if (annualOnly.other > 0) names.push("其他年度扣除");
    out.push({
      id: "annual-only",
      text: `${names.join("、")}（合计 ${fmtMoney(annualOnly.total)}）仅在汇算时扣除，预计可退约 ${fmtMoney(saved)}。`,
    });
  }

  if (a.gapMonths.length > 0) {
    out.push({
      id: "gap",
      text: `有 ${a.gapMonths.length} 个月无工资（${fmtMonths(a.gapMonths)}）：6 万减除与专项附加按全年算，预扣只按在职月份算，多扣部分汇算退回。`,
    });
  }

  const anyOverlap = segs.some((s, i) => segs.slice(i + 1).some((t) => overlaps(s, t)));
  const sequential = segs.length >= 2 && !anyOverlap;
  if (sequential) {
    out.push({
      id: "jobswitch",
      text: `换过工作（${segs.length} 家单位）：每家从入职月重新累计、各用一遍 3% 低档，合并后税率升高通常需补税。`,
    });
  }
  if (anyOverlap) {
    out.push({
      id: "multi",
      text: "多处取薪：每家各减一次 5,000/月，汇算只减一次，需合并补税。",
    });
  }

  if (result.bonus && result.bonus.saving > 1) {
    const better = result.bonus.recommended === "separate" ? "单独" : "并入";
    out.push({
      id: "bonus",
      text: `年终奖换成「${better}」计税可再省 ${fmtMoney(result.bonus.saving)}，汇算时在个税 App 里切换。`,
    });
  }

  if (sadMonthly(profile.deductions) === 0 && annualOnly.total === 0) {
    out.push({
      id: "sad",
      text: "还没勾选任何专项附加扣除：如有平时没在单位报的租房、赡养老人、个人养老金等，在左侧点亮即可算出退税额。",
    });
  }

  if (out.length === 0) out.push({ id: "none", text: "预扣和应纳基本一致，没有明显退补来源。" });
  return out;
}

const STEPS = [
  "3 月 1 日后打开「个人所得税」App。",
  "首页选「综合所得年度汇算」。",
  "用「使用已申报数据填写」，核对收入与扣除，补填专项附加，年终奖计税方式两种都试一下。",
  "提交：退税 1–2 周到卡，补税 6 月 30 日前缴。",
];

export function SettlementTool() {
  const today = useClientToday();
  const nowDate = useMemo(() => new Date(today.year, today.month - 1, today.day), [today.year, today.month, today.day]);
  const targetYear = settlementYearFor(nowDate);
  const { profile, ready, preview, keepPreview, discardPreview, patch, setCity, patchSegment, removeSegment, addSegment, patchDeductions, reset } = useProfile({ settlement: true });
  const [dismissedYearPrompt, setDismissedYearPrompt] = useState(false);
  const showYearPrompt = !preview && !dismissedYearPrompt && profile.year !== targetYear;
  const yearOpts = yearOptions(profile.year, nowDate).map((y) => ({ value: String(y), label: `${y} 年` }));
  const currentMonth = currentMonthFor(profile.year, today);
  const result = useMemo(() => computeAll(profile, currentMonth), [profile, currentMonth]);
  const city = getCity(profile.cityId);
  const hasIncome = profile.segments.some((s) => s.monthlySalary > 0);

  const a = result.annual;
  const isRefund = hasIncome && a.settlement < -0.5;
  const isPay = hasIncome && a.settlement > 0.5;
  const heroLabel = !hasIncome ? "预计退税 / 补税" : isRefund ? "预计退税" : isPay ? "预计补税" : "不退不补";
  const fmtHero = (v: number) => (v < -0.5 ? `+${fmtMoney(-v)}` : v > 0.5 ? fmtMoney(v) : fmtMoney(0));
  const heroValue = hasIncome ? <AnimatedMoney value={a.settlement} format={fmtHero} /> : "—";
  const heroDot = isRefund ? "bg-good" : isPay ? "bg-danger" : "bg-white/40";

  const reasons = useMemo(() => buildReasons(profile, result), [profile, result]);
  const settlementAdvice = result.advice.filter((x) => x.kind === "settlement" || x.kind === "deduction");

  const exemptMeaning = !hasIncome
    ? "填上工作经历和月薪，这里会判断你能不能免办。"
    : a.settlementExempt
      ? "年收入不超 12 万或补税不超 400 元，可以不办、不用补。"
      : isRefund
        ? "退税要自己申请，不办就退不到账。"
        : isPay
          ? "不符合免申报条件，这笔补税必须自己申报缴清。"
          : "照常申报即可，金额为 0。";

  const inputsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [resultsVisible, setResultsVisible] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = resultsRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([entry]) => setResultsVisible(entry.isIntersecting), { threshold: 0.15 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const scrollToResults = () => scrollToEl(resultsRef.current);
  const scrollToInputs = () => scrollToEl(inputsRef.current);

  const dateText = today.dateText;
  const host = new URL(SITE).host;
  const fileName = `汇算清缴-${profile.year}-${dateText}.png`;
  const shareSegments = profile.segments.filter((s) => s.monthlySalary > 0);
  const shareSubtitle = `${city.name} · ${shareSegments
    .map((s) => `${MONTH_NAMES[s.startMonth - 1]}–${MONTH_NAMES[s.endMonth - 1]} ${s.name ? `${s.name} ` : ""}${fmtMoney(s.monthlySalary)}/月${s.bonus ? `，年终奖 ${fmtMoney(s.bonus)}` : ""}`)
    .join("；")}${sadMonthly(profile.deductions) > 0 ? ` · 专项附加 ${fmtMoney(sadMonthly(profile.deductions))}/月` : ""}`;

  const showBar = !showShare;

  /** 测算结果正文：页面和分享弹层用同一份（内部没有可点的操作按钮） */
  const resultsBody = (
    <div className="divide-y divide-line">
      {/* 1. 退补结论 */}
      <section className="min-w-0 space-y-3 pb-4">
        <div className="rounded-xl bg-ink px-5 py-4 text-white">
          <div className="flex items-center gap-1.5 text-xs text-white/70">
            <span className={`h-1.5 w-1.5 rounded-full ${heroDot}`} aria-hidden="true" />
            {heroLabel}
          </div>
          <div className="mt-1 text-4xl font-semibold tabular-nums">{hasIncome ? <AnimatedMoney value={a.settlement} format={fmtHero} onDark /> : "—"}</div>
          <div className="mt-2 text-xs tabular-nums text-white/70">
            {hasIncome ? `预扣估算 ${fmtMoney(a.withheld)} · 全年应纳 ${fmtMoney(a.totalTax)}` : "预扣估算 — · 全年应纳 —"}
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-line rounded-xl border border-line">
          <div className="px-3 py-2.5">
            <div className="text-xs text-muted">办理时间</div>
            <div className="mt-1 text-sm font-semibold tabular-nums text-ink">
              {profile.year + 1} 年 3 月 1 日–6 月 30 日
            </div>
            <div className="mt-0.5 text-xs leading-relaxed text-muted">个税 App 上自己办，不用去大厅。</div>
          </div>
          <div className="px-3 py-2.5">
            <div className="text-xs text-muted">免申报</div>
            <div className="mt-1 text-sm font-semibold text-ink">{!hasIncome ? "—" : a.settlementExempt ? "是" : "否"}</div>
            <div className="mt-0.5 text-xs leading-relaxed text-muted">{exemptMeaning}</div>
          </div>
        </div>
      </section>

      {/* 2. 退补来源 */}
      <section className="py-4">
        <h3 className="text-sm font-semibold text-ink">为什么</h3>
        {hasIncome ? (
          <ul className="mt-1 divide-y divide-line">
            {reasons.map((r) => (
              <li key={r.id} className="py-2 text-sm leading-relaxed text-ink">
                {r.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-muted">填上今年的工作经历和税前月薪，这里会列出退税或补税的来源。</p>
        )}
      </section>

      {/* 3. 办理步骤（与输入无关，始终完整显示） */}
      <section className="py-4">
        <h3 className="text-sm font-semibold text-ink">在个税 App 怎么办</h3>
        <ol className="mt-2 space-y-2">
          {STEPS.map((s, i) => (
            <li key={s} className="flex gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-semibold text-muted">
                {i + 1}
              </span>
              <span className="text-sm leading-relaxed text-ink">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* 4. 减税建议 */}
      <section className="py-4">
        <h3 className="text-sm font-semibold text-ink">减税建议</h3>
        {!hasIncome ? (
          <p className="mt-2 text-sm leading-relaxed text-muted">填上工作经历和月薪，这里会按预计能退多少排出可补报的扣除。</p>
        ) : settlementAdvice.length > 0 ? (
          <div className="mt-1">
            <AdviceList items={settlementAdvice} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">专项附加都填满了，汇算这边没有可再省的。</p>
        )}
      </section>

      <p className="pt-4 text-xs leading-relaxed text-muted">
        {profile.year} 年口径 · 算你自己的：{host}
      </p>
    </div>
  );

  return (
    <div className={`app-root mx-auto max-w-6xl px-4 pt-4 transition-opacity duration-(--dur-base) sm:px-6 pb-10 ${ready ? "opacity-100" : "opacity-0"}`}>
      {preview && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm leading-relaxed text-ink">
          <span className="flex-1">这是链接带来的数据，只是预览，不会覆盖你自己填过的内容。可以直接改着看。</span>
          <Button variant="primary" onClick={keepPreview} className="h-8">
            保留为我的数据
          </Button>
          <Button variant="secondary" onClick={discardPreview} className="h-8">
            回到我的数据
          </Button>
        </div>
      )}

      {showYearPrompt && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm leading-relaxed text-ink">
          <span className="flex-1">
            {profile.year > targetYear
              ? `当前为 ${targetYear} 年度汇算季（${targetYear + 1} 年 3–6 月办理），要切到 ${targetYear} 年度吗？`
              : `当前显示 ${profile.year} 年度，要切换到 ${targetYear} 年度汇算吗？`}
          </span>
          <Button variant="primary" onClick={() => patch({ year: targetYear })} className="h-8">
            切到 {targetYear}
          </Button>
          <Button variant="ghost" onClick={() => setDismissedYearPrompt(true)} className="h-8">
            暂不
          </Button>
        </div>
      )}

      {showShare && (
        <ShareModal
          title={`${profile.year} 年汇算清缴预估`}
          subtitle={shareSubtitle}
          shareUrl={buildShareUrl(profile, "settlement")}
          fileName={fileName}
          onClose={() => setShowShare(false)}
        >
          <section className="report-section rounded-2xl border border-line bg-white p-5">{resultsBody}</section>
        </ShareModal>
      )}

      {/* 精简顶栏：与首页一致 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CityPicker value={profile.cityId} onChange={(id) => setCity(id)} className="w-32 sm:w-36" ariaLabel="工作城市" />
          <Segmented label="汇算年度" value={String(profile.year)} options={yearOpts} onChange={(v) => patch({ year: Number(v) })} />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" onClick={() => setShowShare(true)} className="h-9">
            分享报告
          </Button>
          <details
            ref={menuRef}
            className="relative"
            onToggle={(e) => {
              if (!e.currentTarget.open) setConfirmReset(false);
            }}
          >
            <summary
              aria-label="更多操作"
              className="inline-flex h-9 min-h-11 cursor-pointer list-none items-center justify-center rounded-lg border border-line bg-white px-2.5 text-sm font-medium text-muted hover:bg-paper hover:text-ink sm:min-h-0 [&::-webkit-details-marker]:hidden"
            >
              ⋯
            </summary>
            <div className="pop-in absolute right-0 top-full z-30 mt-1.5 flex w-40 flex-col gap-1 rounded-xl border border-line bg-white p-1.5 shadow-lg">
              <CopyButton text={() => buildShareUrl(profile, "settlement")} variant="ghost" className="w-full justify-start" />
              <Button
                variant={confirmReset ? "danger" : "ghost"}
                className="w-full justify-start"
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  reset();
                  setConfirmReset(false);
                  if (menuRef.current) menuRef.current.open = false;
                }}
              >
                {confirmReset ? "确认清空？" : "重置数据"}
              </Button>
            </div>
          </details>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* 输入列 */}
        <div className="min-w-0 space-y-4" ref={inputsRef}>
          {/* 问题引导快查卡：2 步勾选直接出退补原因与金额 */}
          <Card tone="input" className="space-y-3 p-4!">
            <div>
              <div className="text-xs font-medium text-ink">1. 今年平时没在单位报的扣除（点亮即按汇算补报算退税）</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(() => {
                  const d = profile.deductions;
                  const toggleUnclaimed = (
                    key: MonthlyDeductionKey,
                    isActive: boolean,
                    enablePatch: Partial<Profile["deductions"]>,
                    disablePatch: Partial<Profile["deductions"]>,
                  ) => {
                    const nextSettle = { ...(d.settlementOnly ?? {}) };
                    if (isActive && nextSettle[key]) {
                      delete nextSettle[key];
                      patchDeductions({ ...disablePatch, settlementOnly: Object.keys(nextSettle).length ? nextSettle : undefined });
                    } else {
                      nextSettle[key] = true;
                      patchDeductions({ ...enablePatch, settlementOnly: nextSettle });
                    }
                  };
                  const quickUnclaimed: { id: string; label: string; active: boolean; onClick: () => void }[] = [
                    {
                      id: "rent",
                      label: "租房",
                      active: d.housing === "rent" && !!d.settlementOnly?.housing,
                      onClick: () => toggleUnclaimed("housing", d.housing === "rent", { housing: "rent", rentTier: city.rentTier }, { housing: "none" }),
                    },
                    {
                      id: "loan",
                      label: "首套房贷",
                      active: d.housing === "loan" && !!d.settlementOnly?.housing,
                      onClick: () => toggleUnclaimed("housing", d.housing === "loan", { housing: "loan" }, { housing: "none" }),
                    },
                    {
                      id: "elderly",
                      label: "赡养老人",
                      active: d.elderly !== "none" && !!d.settlementOnly?.elderly,
                      onClick: () => toggleUnclaimed("elderly", d.elderly !== "none", { elderly: "only" }, { elderly: "none" }),
                    },
                    {
                      id: "children",
                      label: "子女教育",
                      active: d.children > 0 && !!d.settlementOnly?.children,
                      onClick: () => toggleUnclaimed("children", d.children > 0, { children: Math.max(1, d.children) }, { children: 0 }),
                    },
                    {
                      id: "pension",
                      label: "个人养老金",
                      active: d.personalPension > 0,
                      onClick: () => patchDeductions({ personalPension: d.personalPension > 0 ? 0 : SAD_STANDARD.personalPensionCap }),
                    },
                    {
                      id: "cert",
                      label: "职业资格证",
                      active: d.continuingEducation === "cert",
                      onClick: () => patchDeductions({ continuingEducation: d.continuingEducation === "cert" ? "none" : "cert" }),
                    },
                  ];
                  return quickUnclaimed.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      aria-pressed={q.active}
                      onClick={q.onClick}
                      className={`rounded-full border px-2.5 py-1 text-xs transition-colors duration-(--dur-fast) ${
                        q.active
                          ? "border-good bg-good/10 font-medium text-good-text"
                          : "border-line bg-white text-ink hover:border-muted/50"
                      }`}
                    >
                      {q.active ? `✓ ${q.label}` : `+ ${q.label}`}
                    </button>
                  ));
                })()}
              </div>
            </div>

            <div className="border-t border-line pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink">2. 今年换过工作或中间有空档？</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const first = profile.segments[0];
                      if (first && profile.segments.length === 1 && first.startMonth === 1 && first.endMonth === 12) {
                        patchSegment(first.id, { endMonth: 10 });
                      }
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-xs ${
                      a.gapMonths.length > 0 ? "border-accent bg-accent/10 font-medium text-accent-text" : "border-line bg-white text-muted hover:text-ink"
                    }`}
                  >
                    {a.gapMonths.length > 0 ? `有 ${a.gapMonths.length} 个月空档` : "设 2 个月空档试试"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (profile.segments.length < 2) {
                        const first = profile.segments[0];
                        if (first && first.endMonth === 12) patchSegment(first.id, { endMonth: 6 });
                        addSegment();
                      }
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-xs ${
                      profile.segments.length >= 2 ? "border-accent bg-accent/10 font-medium text-accent-text" : "border-line bg-white text-muted hover:text-ink"
                    }`}
                  >
                    {profile.segments.length >= 2 ? `已填 ${profile.segments.length} 段工作` : "+ 换过工作"}
                  </button>
                </div>
              </div>
            </div>
          </Card>

          <Card tone="input" title="今年的工作经历" subtitle="点击月份条可直接改起止月，没覆盖的月份即空档。" action={<Button onClick={addSegment}>＋ 加一段</Button>}>
            <Timeline
              segments={profile.segments}
              currentMonth={currentMonth}
              onChangeRange={(segId, startMonth, endMonth) => patchSegment(segId, { startMonth, endMonth })}
            />
            <div className="mt-4 space-y-3">
              {profile.segments.map((s, i) => (
                <SegmentEditor
                  key={s.id}
                  seg={s}
                  index={i}
                  cityId={profile.cityId}
                  resolved={result.socials[s.id]}
                  onChange={(p) => patchSegment(s.id, p)}
                  onRemove={() => removeSegment(s.id)}
                  canRemove={profile.segments.length > 1}
                />
              ))}
            </div>
            {city.note && <p className="mt-3 text-xs text-muted">{city.note}</p>}
          </Card>

          <Card tone="input" title="专项附加扣除">
            <DeductionsEditor
              d={profile.deductions}
              onChange={patchDeductions}
              taxable={hasIncome ? result.annual.taxable : undefined}
              rentTierDefault={city.rentTier}
              allowSettlementOnly
            />
          </Card>
        </div>

        {/* 结果列 */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" id="results" ref={resultsRef}>
          <Card
            title={`${profile.year} 年汇算清缴预估`}
            subtitle="预扣金额由工作经历模拟，实际退补以申报结果为准。"
            action={
              <div className="flex items-center gap-2">
                <ExampleBadge storageKeys={["cn-tax-profile-v1"]} enabled={!preview} />
                {dateText && <span className="text-xs text-muted">{dateText}</span>}
              </div>
            }
          >
            {resultsBody}
          </Card>
          <p className="px-1 text-xs text-muted">
            想看每个月扣了多少税？
            <a href={buildShareUrl(profile, "settlement")} className="text-accent-text underline underline-offset-2">在个税计算器里看全年逐月明细</a>
          </p>
        </div>
      </div>

      <MobileBar show={showBar}>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${isRefund ? "bg-good" : isPay ? "bg-danger" : "bg-line"}`} aria-hidden="true" />
            {heroLabel}
          </div>
          {hasIncome ? <div className="text-lg font-semibold tabular-nums text-ink">{heroValue}</div> : <div className="text-sm leading-relaxed text-muted">填上月薪就能算</div>}
        </div>
        <Button variant="primary" onClick={resultsVisible ? scrollToInputs : scrollToResults} className="h-9 shrink-0">
          {resultsVisible ? "改输入" : "看结果"}
        </Button>
      </MobileBar>
    </div>
  );
}
