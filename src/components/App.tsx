"use client";

import { ExampleBadge } from "./ExampleHint";
import { useEffect, useMemo, useRef, useState } from "react";
import { computeAll, getCity } from "@/lib/tax";
import { currentMonthFor, useProfile } from "@/lib/store";
import { useClientToday } from "@/lib/clientStore";
import { activeTaxYear, isStaleTaxYear, yearOptions } from "@/lib/taxYear";
import { scrollToEl } from "@/lib/scroll";
import { fmtMoney } from "@/lib/format";
import { Button, Card, CopyButton, Field, Hint, Details, MobileBar, NumberInput, Segmented } from "./ui";
import { buildShareUrl } from "@/lib/share";
import { AnimatedMoney } from "./AnimatedMoney";
import { CityPicker } from "./CityPicker";
import { Timeline } from "./Timeline";
import { SegmentEditor } from "./SegmentEditor";
import { DeductionsEditor } from "./DeductionsEditor";
import { EquityEditor } from "./EquityEditor";
import { Summary } from "./Summary";
import { MonthlyChart } from "./MonthlyChart";
import { BonusPanel } from "./BonusPanel";
import { EquityChart } from "./EquityChart";
import { AdviceList } from "./AdviceList";
import { Report } from "./Report";

export function App() {
  const { profile, ready, preview, keepPreview, discardPreview, patch, setCity, patchSegment, removeSegment, addSegment, patchDeductions, reset } = useProfile();
  const today = useClientToday();
  const nowDate = useMemo(() => new Date(today.year, today.month - 1, today.day), [today.year, today.month, today.day]);
  const currentMonth = currentMonthFor(profile.year, today);
  const result = useMemo(() => computeAll(profile, currentMonth), [profile, currentMonth]);
  const city = getCity(profile.cityId);
  const hasIncome = profile.segments.some((s) => s.monthlySalary > 0);
  const [showReport, setShowReport] = useState(false);
  const [equityExpanded, setEquityExpanded] = useState(false);
  const [dismissedYearPrompt, setDismissedYearPrompt] = useState(false);
  const [fullMode, setFullMode] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const menuRef = useRef<HTMLDetailsElement>(null);

  const primarySeg = profile.segments[0];
  const isComplex =
    profile.segments.length > 1 ||
    !primarySeg ||
    primarySeg.startMonth !== 1 ||
    primarySeg.endMonth !== 12 ||
    primarySeg.social.mode !== "auto" ||
    primarySeg.social.housingRate !== undefined ||
    primarySeg.social.supplementaryHousingRate !== undefined ||
    primarySeg.social.extraMonthly !== undefined ||
    !!primarySeg.netSample ||
    !!primarySeg.firstJobOfYear ||
    (!!primarySeg.monthOverrides && Object.keys(primarySeg.monthOverrides).length > 0) ||
    (!!primarySeg.socialOverrides && Object.keys(primarySeg.socialOverrides).length > 0) ||
    profile.equity.events.length > 0 ||
    (profile.equity.plannedExtra ?? 0) > 0;
  const showFull = fullMode || isComplex;
  const primarySocial = primarySeg ? result.socials[primarySeg.id] : undefined;

  const activeYear = activeTaxYear(nowDate);
  const showStaleYear = !preview && !dismissedYearPrompt && isStaleTaxYear(profile.year, nowDate);
  const yearOpts = yearOptions(profile.year, nowDate).map((y) => ({ value: String(y), label: `${y} 年` }));
  const hasEquityActivity = profile.equity.events.length > 0 || (profile.equity.plannedExtra ?? 0) > 0;
  const showEquityCard = profile.equity.taxMode !== "unlisted" || result.equity.income > 0;

  const inputsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const mobileHeroRef = useRef<HTMLDivElement>(null);
  const [resultsVisible, setResultsVisible] = useState(false);
  const [mobileHeroVisible, setMobileHeroVisible] = useState(false);
  useEffect(() => {
    if (!hasIncome) return;
    if (typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === resultsRef.current) setResultsVisible(entry.isIntersecting);
          if (entry.target === mobileHeroRef.current) setMobileHeroVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.15 },
    );
    if (resultsRef.current) obs.observe(resultsRef.current);
    if (mobileHeroRef.current) obs.observe(mobileHeroRef.current);
    return () => obs.disconnect();
  }, [hasIncome, showFull]);
  const scrollToResults = () => scrollToEl(resultsRef.current);
  const scrollToInputs = () => scrollToEl(inputsRef.current);

  const settlement = result.annual.settlement;
  const settlementDot = settlement < -0.5 ? "bg-good" : settlement > 0.5 ? "bg-danger" : "bg-line";
  const settlementText = settlement < -0.5 ? `退税 +${fmtMoney(-settlement)}` : settlement > 0.5 ? `补税 ${fmtMoney(settlement)}` : "无退补";
  const showBar = hasIncome && !showReport && !mobileHeroVisible;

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
      {showStaleYear && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-sm leading-relaxed text-ink">
          <span className="flex-1">
            当前显示 {profile.year} 年度数据，已进入 {activeYear} 年，要切换到 {activeYear} 年度吗？
          </span>
          <Button variant="primary" onClick={() => patch({ year: activeYear })} className="h-8">
            切换到 {activeYear}
          </Button>
          <Button variant="ghost" onClick={() => setDismissedYearPrompt(true)} className="h-8">
            暂不
          </Button>
        </div>
      )}
      {showReport && hasIncome && <Report profile={profile} result={result} currentMonth={currentMonth} onClose={() => setShowReport(false)} />}
      {/* 精简顶栏：左侧城市+年份胶囊，右侧分享报告+更多菜单 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CityPicker value={profile.cityId} onChange={(id) => setCity(id)} className="w-32 sm:w-36" ariaLabel="工作城市" />
          <Segmented label="纳税年度" value={String(profile.year)} options={yearOpts} onChange={(v) => patch({ year: Number(v) })} />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" onClick={() => setShowReport(true)} className="h-9">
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
              <CopyButton text={() => buildShareUrl(profile)} variant="ghost" className="w-full justify-start" />
              <Button
                variant={confirmReset ? "danger" : "ghost"}
                className="w-full justify-start"
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  reset();
                  setFullMode(false);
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
          {!showFull && primarySeg ? (
            <>
              <Card tone="input" className="p-4!">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="税前月薪" hint="支持 2.5w / 3万">
                    <NumberInput
                      value={primarySeg.monthlySalary}
                      onChange={(monthlySalary) => patchSegment(primarySeg.id, { monthlySalary })}
                      prefix="¥"
                      step={1000}
                    />
                  </Field>
                  <Field label="年终奖" hint="可选，自动选最省">
                    <NumberInput
                      value={primarySeg.bonus}
                      placeholder="0"
                      prefix="¥"
                      step={10000}
                      onChange={(bonus) =>
                        patchSegment(primarySeg.id, {
                          bonus: bonus > 0 ? bonus : undefined,
                          bonusMonth: bonus > 0 ? (primarySeg.bonusMonth ?? 12) : undefined,
                        })
                      }
                    />
                  </Field>
                </div>

                {primarySeg.monthlySalary > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-muted">年终奖快填：</span>
                    {[13, 14, 15, 16].map((n) => {
                      const val = Math.round(primarySeg.monthlySalary * (n - 12));
                      const on = Math.abs((primarySeg.bonus ?? 0) - val) < 1;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => patchSegment(primarySeg.id, { bonus: val, bonusMonth: 12 })}
                          className={`rounded-full border px-2.5 py-0.5 tabular-nums transition-colors duration-(--dur-fast) ${
                            on ? "border-accent bg-accent/10 font-medium text-accent-text" : "border-line bg-white text-muted hover:border-muted/50 hover:text-ink"
                          }`}
                        >
                          {n} 薪
                        </button>
                      );
                    })}
                    {(primarySeg.bonus ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => patchSegment(primarySeg.id, { bonus: undefined, bonusMonth: undefined })}
                        className="rounded-full px-2 py-0.5 text-muted hover:text-ink"
                      >
                        清零
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
                  <span className="tabular-nums text-muted">
                    五险一金 <b className="font-medium text-ink">{primarySocial ? `${fmtMoney(primarySocial.monthly)}/月` : "—"}</b>（{city.name}参考）
                  </span>
                  <button
                    type="button"
                    onClick={() => setFullMode(true)}
                    className="font-medium text-accent-text hover:underline"
                  >
                    换过工作 / 工资条反推 ›
                  </button>
                </div>
              </Card>

              {/* 手机首屏即时结论卡：不用划过扣除表单就能在首屏看到结果 */}
              {hasIncome && (
                <div ref={mobileHeroRef} className="rounded-2xl bg-ink px-4 py-3.5 text-white lg:hidden">
                  <div className="flex items-baseline justify-between gap-3">
                    <div>
                      <div className="text-xs text-white/70">{profile.year} 年全年到手</div>
                      <div className="mt-0.5 text-3xl font-semibold tabular-nums">
                        <AnimatedMoney value={result.annual.netTotal} onDark />
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="inline-flex items-center gap-1.5 text-xs text-white/80">
                        <span className={`h-1.5 w-1.5 rounded-full ${settlementDot}`} />
                        {settlementText}
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={scrollToResults}
                          className="mt-1 text-xs text-white/80 underline underline-offset-2"
                        >
                          看逐月明细 ↓
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <Card
              tone="input"
              title="1 · 工作经历"
              subtitle="按段填税前月薪，没覆盖的月份即空档。"
              action={
                <div className="flex items-center gap-1.5">
                  {!isComplex && (
                    <Button variant="ghost" onClick={() => setFullMode(false)}>
                      精简模式
                    </Button>
                  )}
                  <Button onClick={addSegment}>＋ 加一段</Button>
                </div>
              }
            >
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
          )}

          <Card tone="input" id="deductions" className="scroll-mt-6" title={showFull ? "2 · 专项附加扣除" : "专项附加扣除"}>
            <DeductionsEditor
              d={profile.deductions}
              onChange={patchDeductions}
              taxable={hasIncome ? result.annual.taxable : undefined}
              rentTierDefault={city.rentTier}
              allowSettlementOnly={showFull}
            />
          </Card>

          {showFull ? (
            <Card tone="input" title="3 · 期权 / RSU（可选）" subtitle="选计税方式，填今年已兑现金额。">
              <Details summary="填写股权激励收入" open={hasEquityActivity}>
                <EquityEditor plan={profile.equity} onChange={(equity) => patch({ equity })} />
              </Details>
            </Card>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-line bg-white/60 px-4 py-2.5 text-xs text-muted">
              <span>需要多段工作、期权 / RSU 或手动调整基数？</span>
              <button type="button" onClick={() => setFullMode(true)} className="shrink-0 font-medium text-accent-text hover:underline">
                展开完整模式
              </button>
            </div>
          )}
        </div>

        {/* 结果列 */}
        <div className="min-w-0 space-y-5 lg:sticky lg:top-6 lg:self-start" id="results" ref={resultsRef}>
          <>
              <Card
                title={`${profile.year} 年全年测算`}
                subtitle={currentMonth > 0 && currentMonth < 12 ? `按已填收入估算，${currentMonth === 11 ? "12" : `${currentMonth + 1}–12`} 月为预测。` : undefined}
                action={<ExampleBadge storageKeys={["cn-tax-profile-v1"]} enabled={!preview} />}
              >
                {!hasIncome && <Hint>先在左侧填一段工作和税前月薪，下面的数字会实时更新。</Hint>}
                <div className={hasIncome ? "" : "mt-3"}>
                  <Summary a={result.annual} />
                </div>
              </Card>

              <Card title="逐月明细" subtitle="每月到手、扣款，以及预扣税率何时跳档。">
                <MonthlyChart rows={result.rows} currentMonth={currentMonth} />
              </Card>

              {result.bonus && (
                <Card title="年终奖怎么算最省">
                  <BonusPanel b={result.bonus} mode={profile.bonusMode} onMode={(bonusMode) => patch({ bonusMode })} bonusSeparate={result.bonusSeparate} />
                </Card>
              )}

              {showEquityCard ? (
                hasEquityActivity || equityExpanded ? (
                  <Card
                    title="期权 / RSU 兑现规划"
                    subtitle="今年再兑现不同金额各要交多少税，橙点为跳档拐点。"
                    action={
                      !hasEquityActivity ? (
                        <Button variant="ghost" onClick={() => setEquityExpanded(false)}>
                          收起
                        </Button>
                      ) : undefined
                    }
                  >
                    <EquityChart e={result.equity} plan={profile.equity} onChange={(equity) => patch({ equity })} />
                  </Card>
                ) : (
                  <Card>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-ink">期权 / RSU 兑现规划</span>
                      <Button variant="ghost" onClick={() => setEquityExpanded(true)}>
                        展开
                      </Button>
                    </div>
                  </Card>
                )
              ) : null}

              <Card title="减税建议" subtitle="按预计节省排序，均为合规操作。">
                <AdviceList items={result.advice} />
              </Card>
          </>
        </div>
      </div>

      <MobileBar show={showBar}>
        <div className="min-w-0">
          <div className="text-xs text-muted">全年到手</div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-lg font-semibold tabular-nums text-ink">
              <AnimatedMoney value={result.annual.netTotal} />
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <span className={`h-1.5 w-1.5 rounded-full ${settlementDot}`} />
              {settlementText}
            </span>
          </div>
        </div>
        <Button variant="primary" onClick={resultsVisible ? scrollToInputs : scrollToResults} className="h-9 shrink-0">
          {resultsVisible ? "改输入" : "看结果"}
        </Button>
      </MobileBar>
    </div>
  );
}
