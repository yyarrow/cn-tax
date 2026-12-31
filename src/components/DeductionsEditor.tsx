"use client";

import { useState } from "react";
import { SAD_STANDARD, annualTax, annualOnlyDeductions, round2, sadMonthly, sadMonthlySettlementOnly, type MonthlyDeductionKey, type SpecialDeductions } from "@/lib/tax";
import { fmtMoney } from "@/lib/format";
import { Field, NumberInput, Segmented, Select } from "./ui";

function rentMonthly(tier: 1 | 2 | 3): number {
  return tier === 1 ? SAD_STANDARD.rentTier1 : tier === 2 ? SAD_STANDARD.rentTier2 : SAD_STANDARD.rentTier3;
}

/** 计算某项扣除（年额 delta）在当前应纳税所得额下的实际年节税额 */
function taxDelta(taxable: number | undefined, annualAmount: number, active: boolean, withdrawRate = 0): number {
  if (taxable === undefined || annualAmount <= 0) return 0;
  const taxSaving = active
    ? round2(annualTax(taxable + annualAmount) - annualTax(taxable))
    : round2(annualTax(taxable) - annualTax(Math.max(0, taxable - annualAmount)));
  return Math.max(0, Math.round(taxSaving - annualAmount * withdrawRate));
}

function Chip({
  active,
  label,
  saving,
  onClick,
}: {
  active: boolean;
  label: string;
  saving?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors duration-(--dur-fast) active:scale-[.98] ${
        active
          ? "border-accent bg-accent/10 font-medium text-accent-text"
          : "border-line bg-white text-ink hover:border-muted/50 hover:bg-paper/60"
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[10px] leading-none ${
          active ? "bg-accent text-white" : "border border-muted/40 text-transparent"
        }`}
      >
        ✓
      </span>
      <span>{label}</span>
      {saving !== undefined && saving > 0 && (
        <span className={`tabular-nums ${active ? "text-good-text" : "text-muted"}`}>
          {active ? `省${fmtMoney(saving)}` : `+省${fmtMoney(saving)}`}
        </span>
      )}
    </button>
  );
}

export function DeductionsEditor({
  d,
  onChange,
  taxable,
  rentTierDefault,
  allowSettlementOnly = false,
}: {
  d: SpecialDeductions;
  onChange: (p: Partial<SpecialDeductions>) => void;
  /** 传入当前综合所得应纳税所得额，在每个扣除标签上实时标注年省税额 */
  taxable?: number;
  /** 城市默认房租档位（点亮「租房」时自动采用） */
  rentTierDefault?: 1 | 2 | 3;
  /** 是否允许把月度扣除标为「未在单位预扣（汇算补报）」 */
  allowSettlementOnly?: boolean;
}) {
  const [showOther, setShowOther] = useState(false);
  const hasOther = d.seriousIllnessPaid > 0 || d.otherAnnual > 0;
  const otherOpen = showOther || hasOther;

  const monthly = sadMonthly(d);
  const settleOnlyMonthly = sadMonthlySettlementOnly(d);
  const annual = annualOnlyDeductions(d);
  const totalAnnual = monthly * 12 + annual.total;

  const rentActive = d.housing === "rent";
  const loanActive = d.housing === "loan";
  const elderlyActive = d.elderly !== "none";
  const childrenActive = d.children > 0;
  const infantsActive = d.infants > 0;
  const eduActive = d.continuingEducation !== "none";
  const pensionActive = d.personalPension > 0;

  const toggleSettlementOnly = (key: MonthlyDeductionKey) => {
    const next = { ...(d.settlementOnly ?? {}) };
    if (next[key]) delete next[key];
    else next[key] = true;
    onChange({ settlementOnly: Object.keys(next).length > 0 ? next : undefined });
  };

  const activeMonthlyKeys: { key: MonthlyDeductionKey; label: string }[] = [
    ...(rentActive ? [{ key: "housing" as const, label: "租房" }] : []),
    ...(loanActive ? [{ key: "housing" as const, label: "首套房贷" }] : []),
    ...(elderlyActive ? [{ key: "elderly" as const, label: "赡养老人" }] : []),
    ...(childrenActive ? [{ key: "children" as const, label: "子女教育" }] : []),
    ...(infantsActive ? [{ key: "infants" as const, label: "婴幼儿" }] : []),
    ...(d.continuingEducation === "degree" ? [{ key: "continuingEducation" as const, label: "在职学历" }] : []),
  ];

  const rentTier = rentActive ? d.rentTier : (rentTierDefault ?? d.rentTier);
  const rentSaving = taxDelta(taxable, rentMonthly(rentTier) * 12, rentActive);
  const loanSaving = taxDelta(taxable, SAD_STANDARD.housingLoan * 12, loanActive);
  const elderlyAnnual = (d.elderly === "shared" ? d.elderlySharedAmount : SAD_STANDARD.elderlyOnly) * 12;
  const elderlySaving = taxDelta(taxable, elderlyAnnual, elderlyActive);
  const childrenAnnual = Math.max(1, d.children) * SAD_STANDARD.childEducation * 12;
  const childrenSaving = taxDelta(taxable, childrenAnnual, childrenActive);
  const infantsAnnual = Math.max(1, d.infants) * SAD_STANDARD.infant * 12;
  const infantsSaving = taxDelta(taxable, infantsAnnual, infantsActive);
  const eduAnnual =
    d.continuingEducation === "degree" ? SAD_STANDARD.continuingEducationDegree * 12 : SAD_STANDARD.continuingEducationCert;
  const eduSaving = taxDelta(taxable, eduAnnual, eduActive);
  const pensionAnnual = pensionActive ? Math.min(SAD_STANDARD.personalPensionCap, d.personalPension) : SAD_STANDARD.personalPensionCap;
  const pensionSaving = taxDelta(taxable, pensionAnnual, pensionActive, SAD_STANDARD.personalPensionWithdrawRate);

  const anyDetail = rentActive || elderlyActive || childrenActive || infantsActive || eduActive || pensionActive || otherOpen;

  return (
    <div className="space-y-3">
      {/* 可点开关标签：点亮即生效，未选不占高度 */}
      <div className="flex flex-wrap gap-2">
        <Chip
          active={rentActive}
          label="租房"
          saving={rentSaving}
          onClick={() => onChange(rentActive ? { housing: "none" } : { housing: "rent", rentTier: rentTierDefault ?? d.rentTier })}
        />
        <Chip
          active={loanActive}
          label="首套房贷"
          saving={loanSaving}
          onClick={() => onChange({ housing: loanActive ? "none" : "loan" })}
        />
        <Chip
          active={elderlyActive}
          label="赡养老人"
          saving={elderlySaving}
          onClick={() => onChange({ elderly: elderlyActive ? "none" : "only" })}
        />
        <Chip
          active={childrenActive}
          label={childrenActive ? `子女教育 · ${d.children}孩` : "子女教育"}
          saving={childrenSaving}
          onClick={() => onChange({ children: childrenActive ? 0 : 1 })}
        />
        <Chip
          active={infantsActive}
          label={infantsActive ? `婴幼儿 · ${d.infants}孩` : "3岁以下婴幼儿"}
          saving={infantsSaving}
          onClick={() => onChange({ infants: infantsActive ? 0 : 1 })}
        />
        <Chip
          active={eduActive}
          label="继续教育"
          saving={eduSaving}
          onClick={() => onChange({ continuingEducation: eduActive ? "none" : "cert" })}
        />
        <Chip
          active={pensionActive}
          label="个人养老金"
          saving={pensionSaving}
          onClick={() => onChange({ personalPension: pensionActive ? 0 : SAD_STANDARD.personalPensionCap })}
        />
        <Chip
          active={otherOpen}
          label="大病 / 其他"
          onClick={() => {
            if (otherOpen && !hasOther) setShowOther(false);
            else if (otherOpen && hasOther) {
              setShowOther(false);
              onChange({ seriousIllnessPaid: 0, otherAnnual: 0 });
            } else {
              setShowOther(true);
            }
          }}
        />
      </div>

      {/* 仅展开已点亮且需要微调的项 */}
      {anyDetail && (
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-paper/70 p-3">
          {rentActive && (
            <Field label="租房档位" className="col-span-2">
              <Select value={d.rentTier} onChange={(e) => onChange({ rentTier: Number(e.target.value) as 1 | 2 | 3 })}>
                <option value={1}>直辖市 / 省会 / 计划单列市（{SAD_STANDARD.rentTier1}/月）</option>
                <option value={2}>户籍人口 &gt; 100 万（{SAD_STANDARD.rentTier2}/月）</option>
                <option value={3}>其他城市（{SAD_STANDARD.rentTier3}/月）</option>
              </Select>
            </Field>
          )}

          {elderlyActive && (
            <>
              <Field label="赡养方式" className={d.elderly === "shared" ? "col-span-2 sm:col-span-1" : "col-span-2"}>
                <Segmented
                  label="赡养老人方式"
                  value={d.elderly === "shared" ? "shared" : "only"}
                  onChange={(v) => onChange({ elderly: v })}
                  options={[
                    { value: "only", label: `独生（${SAD_STANDARD.elderlyOnly}/月）` },
                    { value: "shared", label: "非独生分摊" },
                  ]}
                />
              </Field>
              {d.elderly === "shared" && (
                <Field label="我分摊的金额" hint={`上限 ${SAD_STANDARD.elderlySharedMax}/月`} className="col-span-2 sm:col-span-1">
                  <NumberInput
                    value={d.elderlySharedAmount}
                    onChange={(v) => onChange({ elderlySharedAmount: Math.min(SAD_STANDARD.elderlySharedMax, v) })}
                    prefix="¥"
                    max={SAD_STANDARD.elderlySharedMax}
                  />
                </Field>
              )}
            </>
          )}

          {childrenActive && (
            <Field label="子女教育（2000/月/孩）">
              <NumberInput value={d.children} onChange={(children) => onChange({ children: Math.max(0, Math.round(children)) })} suffix="个孩子" max={10} step={1} />
            </Field>
          )}

          {infantsActive && (
            <Field label="3 岁以下婴幼儿（2000/月/孩）">
              <NumberInput value={d.infants} onChange={(infants) => onChange({ infants: Math.max(0, Math.round(infants)) })} suffix="个孩子" max={10} step={1} />
            </Field>
          )}

          {eduActive && (
            <div className="col-span-2 space-y-1">
              <p className="text-xs font-medium text-muted">继续教育类型</p>
              <Segmented
                label="继续教育类型"
                value={d.continuingEducation === "degree" ? "degree" : "cert"}
                onChange={(v) => onChange({ continuingEducation: v })}
                options={[
                  { value: "cert", label: `职业资格证（${SAD_STANDARD.continuingEducationCert}/年）` },
                  { value: "degree", label: `在职学历（${SAD_STANDARD.continuingEducationDegree}/月）` },
                ]}
              />
            </div>
          )}

          {pensionActive && (
            <Field label="个人养老金年缴" hint={`上限 ${SAD_STANDARD.personalPensionCap}/年`} className="col-span-2 sm:col-span-1">
              <NumberInput
                value={d.personalPension}
                onChange={(v) => onChange({ personalPension: Math.min(SAD_STANDARD.personalPensionCap, v) })}
                prefix="¥"
                max={SAD_STANDARD.personalPensionCap}
                step={1000}
              />
            </Field>
          )}

          {otherOpen && (
            <>
              <Field label="大病医疗自付" hint={`超 ${SAD_STANDARD.seriousIllnessThreshold} 部分可扣`} className="col-span-2 sm:col-span-1">
                <NumberInput value={d.seriousIllnessPaid} onChange={(seriousIllnessPaid) => onChange({ seriousIllnessPaid })} prefix="¥" />
              </Field>
              <Field label="其他年度扣除" hint="税优健康险、企业年金等" className="col-span-2 sm:col-span-1">
                <NumberInput value={d.otherAnnual} onChange={(otherAnnual) => onChange({ otherAnnual })} prefix="¥" />
              </Field>
            </>
          )}
        </div>
      )}

      {/* 汇算补报标记：仅在开启 allowSettlementOnly 且有已选月度扣除时显示 */}
      {allowSettlementOnly && activeMonthlyKeys.length > 0 && (
        <div className="rounded-xl border border-line bg-paper/50 p-3">
          <p className="text-xs font-medium text-ink">哪些项目平时没在单位报（留到汇算补报退税）？</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {activeMonthlyKeys.map(({ key, label }) => {
              const on = !!d.settlementOnly?.[key];
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSettlementOnly(key)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-colors duration-(--dur-fast) ${
                    on
                      ? "border-good bg-good/10 font-medium text-good-text"
                      : "border-line bg-white text-muted hover:border-muted/50 hover:text-ink"
                  }`}
                >
                  {label} · {on ? "汇算补报" : "单位已扣"}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 精简一行合计 */}
      <p className="text-xs tabular-nums text-muted">
        {totalAnnual > 0 ? (
          <>
            已选扣除：每月 <b className="text-ink">{fmtMoney(monthly)}</b>，全年 <b className="text-ink">{fmtMoney(totalAnnual)}</b>
            {settleOnlyMonthly > 0 ? `（其中 ${fmtMoney(settleOnlyMonthly)}/月汇算补报）` : annual.total > 0 ? `（含汇算扣除 ${fmtMoney(annual.total)}）` : ""}
          </>
        ) : (
          "点亮符合条件的项目，右侧到手和省税额即时更新。"
        )}
      </p>
    </div>
  );
}
