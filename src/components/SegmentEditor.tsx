"use client";

import { useState } from "react";
import { MONTH_NAMES, getCity, type ResolvedSocial, type Segment, type SocialConfig, type SocialMode } from "@/lib/tax";
import { salaryFor } from "@/lib/tax/withholding";
import { fmtMoney } from "@/lib/format";
import { Button, Details, Field, MonthSelect, NumberInput, Segmented, TextInput } from "./ui";
import { segmentColor } from "./Timeline";

export function SegmentEditor({
  seg,
  index,
  cityId,
  resolved,
  onChange,
  onRemove,
  canRemove,
}: {
  seg: Segment;
  index: number;
  cityId: string;
  resolved?: ResolvedSocial;
  onChange: (p: Partial<Segment>) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const city = getCity(cityId);
  const social = seg.social;
  const patchSocial = (p: Partial<SocialConfig>) => onChange({ social: { ...social, ...p } });
  const months = seg.endMonth - seg.startMonth + 1;
  const hasSample = !!seg.netSample;
  const monthsInSegment = Array.from({ length: months }, (_, i) => seg.startMonth + i);
  const socialNormal = resolved?.monthly ?? 0;

  const overrideCount = monthsInSegment.filter((m) => seg.monthOverrides?.[m] !== undefined || seg.socialOverrides?.[m] !== undefined).length;
  const negativeMonths = monthsInSegment.filter((m) => salaryFor(seg, m) - (seg.socialOverrides?.[m] ?? socialNormal) < 0);
  // 某月工资被改低（常见于半月入职 / 离职月），且该月五险一金仍是整月默认值 → 给出「未缴 ¥0」一键提示
  const loweredFullSocialMonths = monthsInSegment.filter((m) => {
    const o = seg.monthOverrides?.[m];
    return o !== undefined && o < seg.monthlySalary * 0.85 && seg.socialOverrides?.[m] === undefined && socialNormal > 0;
  });

  // 年中调基快捷输入（如 7 月起五险一金变为新金额）
  const defaultAdjustMonth = seg.startMonth <= 7 && seg.endMonth >= 7 ? 7 : Math.min(seg.endMonth, seg.startMonth + 1);
  const [adjustMonth, setAdjustMonth] = useState(defaultAdjustMonth);
  const [adjustAmount, setAdjustAmount] = useState<number | undefined>(undefined);
  const effectiveAdjustMonth = Math.min(seg.endMonth, Math.max(seg.startMonth, adjustMonth));

  const setMonthSocial = (m: number, val: number | undefined) => {
    const next = { ...(seg.socialOverrides ?? {}) };
    if (val === undefined) delete next[m];
    else next[m] = Math.max(0, val);
    onChange({ socialOverrides: Object.keys(next).length > 0 ? next : undefined });
  };

  const applyMidYearSocial = () => {
    if (adjustAmount === undefined || adjustAmount < 0) return;
    const next = { ...(seg.socialOverrides ?? {}) };
    for (let m = effectiveAdjustMonth; m <= seg.endMonth; m++) {
      if (Math.abs(adjustAmount - socialNormal) <= 0.5) delete next[m];
      else next[m] = adjustAmount;
    }
    onChange({ socialOverrides: Object.keys(next).length > 0 ? next : undefined });
  };

  const sourceTag = { preset: "估算", inferred: "反推", manual: "手填", inferFailed: "估算" }[resolved?.source ?? "preset"];
  const sourceLabel = {
    preset: `${city.name}参考，公积金 ${((social.housingRate ?? city.housingRateDefault) * 100).toFixed(0)}%`,
    inferred: "",
    manual: "",
    inferFailed: "反推失败，改用参考值",
  }[resolved?.source ?? "preset"];

  const socialModeOptions: { value: SocialMode; label: string }[] = [
    { value: "auto", label: "城市参考" },
    { value: "infer", label: "工资条反推" },
    { value: "manual", label: "手动设置" },
  ];

  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="mb-3 flex items-center gap-2">
        <i className="h-3 w-3 shrink-0 rounded-sm" style={{ background: segmentColor(index) }} />
        <TextInput ariaLabel={`工作 ${index + 1} 名称`} value={seg.name} onChange={(name) => onChange({ name })} placeholder={`公司 / 工作 ${index + 1}`} className="max-w-[200px]" />
        <span className="ml-auto whitespace-nowrap text-xs text-muted">{months} 个月</span>
        {canRemove && (
          <Button variant="danger" onClick={onRemove} className="h-7 px-2">
            删除
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="开始">
          <MonthSelect value={seg.startMonth} onChange={(m) => onChange({ startMonth: m, endMonth: Math.max(m, seg.endMonth) })} />
        </Field>
        <Field label="结束">
          <MonthSelect value={seg.endMonth} min={seg.startMonth} onChange={(m) => onChange({ endMonth: m })} />
        </Field>
        <Field label="税前月薪" className="col-span-2">
          <NumberInput value={seg.monthlySalary} onChange={(monthlySalary) => onChange({ monthlySalary })} prefix="¥" step={1000} />
        </Field>
      </div>

      {/* 按月调整工资 & 离职/入职月五险一金 & 7 月调基 */}
      <div className="mt-2.5">
        <Details summary={overrideCount > 0 ? `已调整 ${overrideCount} 个月的工资 / 五险一金` : "某月工资不同、离职停缴或 7 月调基？"} open={overrideCount > 0}>
          <div className="overflow-x-auto pb-1">
            <table className="w-full border-separate border-spacing-x-1.5 border-spacing-y-1 text-xs">
              <thead>
                <tr>
                  <th className="w-16 text-left font-normal text-muted" />
                  {monthsInSegment.map((m) => (
                    <th key={m} className="font-medium text-muted">
                      {MONTH_NAMES[m - 1]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="whitespace-nowrap text-muted">税前工资</td>
                  {monthsInSegment.map((m) => (
                    <td key={m} className="min-w-[78px]">
                      <NumberInput
                        dense
                        ariaLabel={`${MONTH_NAMES[m - 1]}税前工资`}
                        value={seg.monthOverrides?.[m]}
                        placeholder={String(seg.monthlySalary)}
                        step={1000}
                        onEmpty={() => {
                          const next = { ...(seg.monthOverrides ?? {}) };
                          delete next[m];
                          onChange({ monthOverrides: Object.keys(next).length > 0 ? next : undefined });
                        }}
                        onChange={(v) => {
                          const next = { ...(seg.monthOverrides ?? {}) };
                          if (v > 0 && Math.abs(v - seg.monthlySalary) > 0.5) next[m] = v;
                          else delete next[m];
                          onChange({ monthOverrides: Object.keys(next).length > 0 ? next : undefined });
                        }}
                      />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="whitespace-nowrap align-top pt-1.5 text-muted">五险一金</td>
                  {monthsInSegment.map((m) => {
                    const overridden = seg.socialOverrides?.[m];
                    const isZero = overridden === 0;
                    const isFull = overridden === undefined;
                    const negative = negativeMonths.includes(m);
                    return (
                      <td key={m} className="min-w-[78px] align-top">
                        <div className="space-y-1">
                          <div className="grid grid-cols-2 overflow-hidden rounded-md border border-line bg-paper text-[11px]">
                            <button
                              type="button"
                              onClick={() => setMonthSocial(m, undefined)}
                              className={`py-0.5 text-center transition-colors ${isFull ? "bg-white font-medium text-ink shadow-xs" : "text-muted hover:text-ink"}`}
                            >
                              整月
                            </button>
                            <button
                              type="button"
                              onClick={() => setMonthSocial(m, 0)}
                              className={`py-0.5 text-center transition-colors ${isZero ? "bg-accent text-white font-medium" : "text-muted hover:text-ink"}`}
                            >
                              未缴
                            </button>
                          </div>
                          <NumberInput
                            dense
                            ariaLabel={`${MONTH_NAMES[m - 1]}个人五险一金`}
                            value={overridden}
                            placeholder={String(Math.round(socialNormal))}
                            step={100}
                            className={negative ? "rounded-lg ring-2 ring-danger/50" : ""}
                            onEmpty={() => setMonthSocial(m, undefined)}
                            onChange={(v) => {
                              if (Math.abs(v - socialNormal) <= 0.5) setMonthSocial(m, undefined);
                              else setMonthSocial(m, v);
                            }}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {loweredFullSocialMonths.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-accent/5 px-3 py-2 text-xs text-ink">
              <span className="text-muted">
                国内社保按自然月整月缴（不按在职天数折算）；若{loweredFullSocialMonths.map((m) => MONTH_NAMES[m - 1]).join("、")}已停缴：
              </span>
              {loweredFullSocialMonths.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonthSocial(m, 0)}
                  className="rounded-full border border-accent bg-white px-2.5 py-0.5 font-medium text-accent-text hover:bg-accent/10"
                >
                  设 {MONTH_NAMES[m - 1]} 未缴（¥0）
                </button>
              ))}
            </div>
          )}

          {negativeMonths.length > 0 && (
            <p className="mt-1.5 text-xs text-danger-text">
              {negativeMonths.map((m) => MONTH_NAMES[m - 1]).join("、")}到手为负：如当月未缴请点「未缴」，或填实际扣款。
            </p>
          )}

          {months >= 2 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2.5 text-xs">
              <span className="text-muted">年中调基：从</span>
              <MonthSelect
                value={effectiveAdjustMonth}
                min={seg.startMonth}
                max={seg.endMonth}
                onChange={setAdjustMonth}
                className="h-8! w-20! text-xs!"
              />
              <span className="text-muted">起变为</span>
              <div className="w-28">
                <NumberInput
                  dense
                  ariaLabel="调基后个人五险一金"
                  value={adjustAmount}
                  placeholder={String(Math.round(socialNormal))}
                  prefix="¥"
                  step={100}
                  onEmpty={() => setAdjustAmount(undefined)}
                  onChange={setAdjustAmount}
                />
              </div>
              <Button variant="secondary" className="h-8! min-h-0! px-2.5! text-xs!" disabled={adjustAmount === undefined} onClick={applyMidYearSocial}>
                应用至 {MONTH_NAMES[seg.endMonth - 1]}
              </Button>
            </div>
          )}
        </Details>
      </div>

      {/* 五险一金：单层折叠 + 三态 Segmented，告别折叠套折叠 */}
      <div className="mt-3 rounded-lg bg-paper p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            五险一金（个人）
            <span className="rounded bg-white px-1.5 py-0.5 text-xs text-muted">{sourceTag}</span>
          </span>
          <span className="text-sm font-semibold tabular-nums text-ink">{resolved ? `${fmtMoney(resolved.monthly)} / 月` : "—"}</span>
        </div>
        {(sourceLabel || resolved?.note) && <p className="mt-1 text-xs text-muted">{[sourceLabel, resolved?.note].filter(Boolean).join("，")}</p>}
        {resolved?.sample && (
          <p className="mt-1 text-xs tabular-nums text-muted">
            {MONTH_NAMES[resolved.sample.month - 1]}：税前 {fmtMoney(resolved.sample.gross)} − 五险一金 <b className="text-ink">{fmtMoney(resolved.sample.social)}</b> − 个税 <b className="text-ink">{fmtMoney(resolved.sample.tax)}</b> = 到手 {fmtMoney(resolved.sample.net)}
          </p>
        )}
        {resolved?.warning && <p className="mt-1 text-xs text-danger-text">{resolved.warning}</p>}
        {resolved?.breakdown && social.mode !== "infer" && (
          <p className="mt-1 text-xs text-muted/80">
            养老 {fmtMoney(resolved.breakdown.pension)} · 医疗 {fmtMoney(resolved.breakdown.medical)} · 失业 {fmtMoney(resolved.breakdown.unemployment)} · 公积金 {fmtMoney(resolved.breakdown.housing + resolved.breakdown.supplementaryHousing)}
            {resolved.breakdown.extra ? ` · 其他 ${fmtMoney(resolved.breakdown.extra)}` : ""}
          </p>
        )}

        <div className="mt-3">
          <Details summary="校准五险一金（工资条反推 / 手动设置）" open={hasSample || social.mode !== "auto"}>
            <div className="space-y-3">
              <Segmented
                label="五险一金计算方式"
                value={social.mode}
                options={socialModeOptions}
                onChange={(mode) => {
                  if (mode === "auto") onChange({ netSample: undefined, social: { ...social, mode: "auto" } });
                  else if (mode === "infer") {
                    onChange({
                      netSample: seg.netSample ?? { month: Math.min(seg.endMonth, Math.max(seg.startMonth, seg.startMonth + 1)), amount: 0 },
                      social: { ...social, mode: "infer" },
                    });
                  } else patchSocial({ mode: "manual" });
                }}
              />

              {social.mode === "auto" && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="公积金比例" hint={`${city.name}常见 ${(city.housingRateDefault * 100).toFixed(0)}%`}>
                    <NumberInput value={Math.round((social.housingRate ?? city.housingRateDefault) * 100)} suffix="%" onChange={(v) => patchSocial({ housingRate: Math.min(20, Math.max(0, v)) / 100 })} />
                  </Field>
                  <Field label="补充公积金" hint="没有填 0">
                    <NumberInput value={Math.round((social.supplementaryHousingRate ?? 0) * 100)} suffix="%" onChange={(v) => patchSocial({ supplementaryHousingRate: Math.min(20, Math.max(0, v)) / 100 })} />
                  </Field>
                </div>
              )}

              {social.mode === "infer" && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-[1.2fr_0.8fr_1fr_auto]">
                    <Field label="某月到手">
                      <NumberInput
                        value={seg.netSample?.amount}
                        placeholder="税后到手"
                        prefix="¥"
                        onChange={(amount) =>
                          onChange({
                            netSample: { month: seg.netSample?.month ?? Math.min(seg.endMonth, Math.max(seg.startMonth, seg.startMonth + 1)), amount, tax: seg.netSample?.tax },
                            social: { ...social, mode: "infer" },
                          })
                        }
                      />
                    </Field>
                    <Field label="月份">
                      <MonthSelect
                        value={seg.netSample?.month ?? seg.startMonth}
                        min={seg.startMonth}
                        max={seg.endMonth}
                        onChange={(month) => onChange({ netSample: { month, amount: seg.netSample?.amount ?? 0, tax: seg.netSample?.tax } })}
                      />
                    </Field>
                    <Field label="工资条个税" className="col-span-2 sm:col-span-1">
                      <NumberInput
                        value={seg.netSample?.tax}
                        placeholder="可选"
                        prefix="¥"
                        onEmpty={() => seg.netSample && onChange({ netSample: { ...seg.netSample, tax: undefined } })}
                        onChange={(tax) => seg.netSample && onChange({ netSample: { ...seg.netSample, tax } })}
                      />
                    </Field>
                    <div className="mt-5">
                      {hasSample && (
                        <Button variant="ghost" onClick={() => onChange({ netSample: undefined, social: { ...social, mode: "auto" } })} className="h-9 px-2">
                          清除
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-muted">填一个普通月份的到手即可反推；填上个税可直接相减。</p>
                </div>
              )}

              {social.mode === "manual" && (
                <div className="space-y-3">
                  <Field label="五险一金合计" hint="填了优先按合计算，清空后按下方明细算">
                    <NumberInput
                      value={social.totalMonthly}
                      placeholder="元 / 月"
                      prefix="¥"
                      step={100}
                      onEmpty={() => patchSocial({ totalMonthly: undefined })}
                      onChange={(v) => patchSocial(v > 0 ? { totalMonthly: v, mode: "manual" } : { totalMonthly: undefined })}
                    />
                  </Field>
                  <div className={`space-y-3 ${social.totalMonthly !== undefined ? "opacity-50" : ""}`}>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Field label="社保基数" hint={`${city.socialMin}–${city.socialMax}`}>
                        <NumberInput value={social.socialBase} placeholder="=月薪" onEmpty={() => patchSocial({ socialBase: undefined })} onChange={(v) => patchSocial({ socialBase: v || undefined, mode: "manual" })} />
                      </Field>
                      <Field label="公积金基数" hint={`上限 ${city.housingMax}`}>
                        <NumberInput value={social.housingBase} placeholder="=月薪" onEmpty={() => patchSocial({ housingBase: undefined })} onChange={(v) => patchSocial({ housingBase: v || undefined, mode: "manual" })} />
                      </Field>
                      <Field label="公积金比例" className="col-span-2 sm:col-span-1">
                        <NumberInput value={Math.round((social.housingRate ?? city.housingRateDefault) * 100)} suffix="%" onChange={(v) => patchSocial({ housingRate: Math.min(20, Math.max(0, v)) / 100 })} />
                      </Field>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <Field label="养老比例">
                        <NumberInput ariaLabel="养老个人比例（%）" value={+(((social.pensionRate ?? city.pensionRate) * 100).toFixed(2))} suffix="%" step={0.5} onChange={(v) => patchSocial({ pensionRate: v / 100 })} />
                      </Field>
                      <Field label="医疗比例">
                        <NumberInput ariaLabel="医疗个人比例（%）" value={+(((social.medicalRate ?? city.medicalRate) * 100).toFixed(2))} suffix="%" step={0.5} onChange={(v) => patchSocial({ medicalRate: v / 100 })} />
                      </Field>
                      <Field label="失业比例">
                        <NumberInput ariaLabel="失业个人比例（%）" value={+(((social.unemploymentRate ?? city.unemploymentRate) * 100).toFixed(2))} suffix="%" step={0.1} onChange={(v) => patchSocial({ unemploymentRate: v / 100 })} />
                      </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="补充公积金">
                        <NumberInput value={Math.round((social.supplementaryHousingRate ?? 0) * 100)} suffix="%" onChange={(v) => patchSocial({ supplementaryHousingRate: Math.min(20, Math.max(0, v)) / 100 })} />
                      </Field>
                      <Field label="其他税前扣除" hint="企业年金等，元/月">
                        <NumberInput value={social.extraMonthly} placeholder="0" prefix="¥" onChange={(v) => patchSocial({ extraMonthly: v })} />
                      </Field>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Details>
        </div>
      </div>

      <div className="mt-3">
        <Details summary="年终奖与应届设置" open={!!seg.bonus || !!seg.firstJobOfYear}>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="年终奖（可选）">
              <NumberInput value={seg.bonus} placeholder="0" prefix="¥" step={5000} onEmpty={() => onChange({ bonus: undefined })} onChange={(bonus) => onChange({ bonus, bonusMonth: seg.bonusMonth ?? seg.endMonth })} />
            </Field>
            <Field label="发放月份">
              <MonthSelect value={Math.min(seg.endMonth, Math.max(seg.startMonth, seg.bonusMonth ?? seg.endMonth))} min={seg.startMonth} max={seg.endMonth} onChange={(bonusMonth) => onChange({ bonusMonth })} />
            </Field>
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={!!seg.firstJobOfYear} onChange={(e) => onChange({ firstJobOfYear: e.target.checked })} className="accent-accent" />
            今年首份工作（应届 / 之前无收入），减除费用从 1 月累计
          </label>
        </Details>
      </div>
    </div>
  );
}
