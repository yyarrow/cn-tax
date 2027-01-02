"use client";

import { useEffect, useRef, useState } from "react";
import { flexBreakeven, fmtAgeYM, fmtYearsMonths, type FlexBreakeven, type ScenarioPoint } from "@/lib/pension";
import { fmtMoney } from "@/lib/format";
import { useArmed } from "@/lib/useArmed";
import { FlexSummary } from "./FlexSummary";

export type ScenarioMode = "flex" | "stop";

const W = 720;
const GRAY_TOP = "#c9c7c0";
const GRAY_BOTTOM = "#dedcd5";
/** 容器窄于这个宽度（px）就改用横向条形列表 */
const NARROW_PX = 560;

/** 坐标轴文字：弹性 = "61岁" / "62岁" "7个月"；停缴 = "45岁" "停缴" */
function axisLines(p: ScenarioPoint): [string, string] {
  if (p.ageMonths !== undefined) {
    const y = Math.floor(p.ageMonths / 12);
    const m = p.ageMonths % 12;
    return [`${y}岁`, m ? `${m}个月` : ""];
  }
  if (p.stopAge !== undefined) return [`${p.stopAge}岁`, "停缴"];
  return ["缴到", "退休"];
}

function SeriesDot({ color, children }: { color: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <i className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
      {children}
    </span>
  );
}

/** 弹性退休累计领取回本对比卡片 + 迷你交叉曲线 */
function FlexBreakevenBox({ data, focusIsEarly }: { data: FlexBreakeven; focusIsEarly: boolean }) {
  const crossAgeText = fmtAgeYM(data.crossoverAgeYears, data.crossoverAgeRemMonths);
  const startAge = data.earlierAgeMonths / 12;
  const laterAge = data.laterAgeMonths / 12;
  const crossAge = data.crossoverAgeMonths / 12;
  const endAge = Math.max(88, Math.min(100, Math.ceil(crossAge) + 5));
  const showDot = crossAge <= endAge;

  const cumEarlier = (age: number) => Math.max(0, (age - startAge) * 12) * data.earlierMonthlyToday;
  const cumLater = (age: number) => Math.max(0, (age - laterAge) * 12) * data.laterMonthlyToday;
  const maxCum = Math.max(cumEarlier(endAge), cumLater(endAge), 1);

  const cw = 360;
  const ch = 104;
  const pL = 8;
  const pR = 12;
  const pT = 18;
  const pB = 20;
  const xOf = (age: number) => pL + ((age - startAge) / Math.max(1, endAge - startAge)) * (cw - pL - pR);
  const yOf = (val: number) => pT + (1 - val / maxCum) * (ch - pT - pB);

  const earlyPath = `M ${xOf(startAge).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(endAge).toFixed(1)} ${yOf(cumEarlier(endAge)).toFixed(1)}`;
  const latePath = `M ${xOf(laterAge).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(endAge).toFixed(1)} ${yOf(cumLater(endAge)).toFixed(1)}`;
  const dotX = xOf(Math.min(crossAge, endAge));
  const dotY = yOf(cumLater(Math.min(crossAge, endAge)));
  const dotAnchor = dotX > cw * 0.7 ? "end" : dotX < cw * 0.28 ? "start" : "middle";

  return (
    <div className="mt-3 rounded-xl border border-line bg-paper/70 px-3.5 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-ink">
          累计领取回本测算（{data.earlierLabel} vs {data.laterLabel}）
        </span>
        <span className="text-sm font-semibold tabular-nums text-accent-text">
          {crossAge > 100 ? "超 100 岁才追平" : `约 ${crossAgeText}追平`}
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed tabular-nums text-muted">
        {focusIsEarly
          ? `提前到 ${data.earlierLabel}先领 ${fmtYearsMonths(data.gapMonths)}（按今日购买力累计先拿约 ${fmtMoney(data.headStartToday)}）；${data.laterLabel}起领后每月多领 ${fmtMoney(data.monthlyDiffToday)}，需连领 ${fmtYearsMonths(data.catchupMonths)} 才追平累计总额。`
          : `推迟到 ${data.laterLabel}前 ${fmtYearsMonths(data.gapMonths)}少领约 ${fmtMoney(data.headStartToday)}（今日购买力）；起领后每月多领 ${fmtMoney(data.monthlyDiffToday)}，需连领 ${fmtYearsMonths(data.catchupMonths)}（到 ${crossAgeText}）回本反超。`}
      </p>
      <div className="mt-2">
        <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full max-w-md" role="img" aria-label={`累计领取对比：${data.earlierLabel}与${data.laterLabel}约在${crossAgeText}追平`}>
          <line x1={pL} x2={cw - pR} y1={ch - pB} y2={ch - pB} stroke="var(--line)" />
          {showDot && <line x1={dotX} x2={dotX} y1={dotY} y2={ch - pB} stroke="var(--accent)" strokeDasharray="3 3" strokeOpacity={0.6} />}
          <path d={earlyPath} fill="none" stroke="var(--series-social)" strokeWidth={2} />
          <path d={latePath} fill="none" stroke="var(--accent)" strokeWidth={2} />
          {showDot && (
            <>
              <circle cx={dotX} cy={dotY} r={4} fill="var(--accent)" stroke="white" strokeWidth={1.5} />
              <text x={dotX} y={Math.max(11, dotY - 7)} textAnchor={dotAnchor} fontSize={10.5} fontWeight={600} fill="var(--accent-text)">
                {Math.round(crossAge)}岁追平
              </text>
            </>
          )}
          <text x={xOf(startAge)} y={ch - 5} textAnchor="start" fontSize={10} fill="var(--muted)">
            {Math.floor(startAge)}岁
          </text>
          <text x={xOf(laterAge)} y={ch - 5} textAnchor="middle" fontSize={10} fill="var(--muted)">
            {Math.floor(laterAge)}岁
          </text>
          <text x={xOf(endAge)} y={ch - 5} textAnchor="end" fontSize={10} fill="var(--muted)">
            {endAge}岁
          </text>
        </svg>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
          <span className="inline-flex items-center gap-3">
            <SeriesDot color="var(--series-social)">{`${data.earlierLabel}累计`}</SeriesDot>
            <SeriesDot color="var(--accent)">{`${data.laterLabel}累计`}</SeriesDot>
          </span>
          <span>仅比累计养老金（今日购买力），不含晚退期间工资与缴费</span>
        </div>
      </div>
    </div>
  );
}

export function ScenarioChart({
  points,
  mode,
  statutoryAge,
  cityName,
  staticMode = false,
}: {
  points: ScenarioPoint[];
  mode: ScenarioMode;
  /** 法定退休年龄文案，如 "63 岁" */
  statutoryAge: string;
  /** 工作城市名（续交小结里「{当地}停缴当年标准」用） */
  cityName: string;
  staticMode?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  // 容器宽度：SSR / 首帧是 null，按宽屏渲染；挂载后量一次并跟随变化
  const [boxW, setBoxW] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  // 挂载稳定后数据再变才做过渡，首屏不做生长动画
  const armed = useArmed();

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setBoxW(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // SVG 用 viewBox 缩放时文字会跟着缩小：k = viewBox 宽度 / 实际渲染宽度，fontSize = 12 * k 保持屏幕上 12px
  const k = boxW ? W / boxW : 1;
  const listMode = staticMode || (boxW !== null && boxW < NARROW_PX);

  const n = points.length;
  if (n === 0) {
    return <p className="rounded-lg bg-paper px-3 py-2 text-xs leading-relaxed text-muted">{mode === "flex" ? "已到可以弹性退休的年龄范围，没有可以比较的提前 / 延迟情景。" : "离法定退休不到一年，没有可以比较的停缴情景。"}</p>;
  }

  const fs = 12 * k;
  const padL = 8;
  const padR = 8;
  const colW = (W - padL - padR) / n;
  const barW = Math.min(colW * 0.62, 72);
  const labelW = Math.max(...points.map((p) => fmtMoney(p.total).length)) * fs * 0.62 + 6 * k;
  const padT = fs + 12 * k;
  const padB = fs * 2 + 14 * k;
  const plotH = 150 * Math.max(1, 0.9 * k);
  const H = padT + plotH + padB;
  const base = padT + plotH;
  const axisMax = Math.max(1, ...points.map((p) => p.total)) * 1.04;

  const currentIdx = points.findIndex((p) => p.isCurrent);
  const current = currentIdx >= 0 ? points[currentIdx] : undefined;
  // 没点选时，结论默认比较「最早」的那个点（和当前方案不同的第一个）
  const defaultFocus = points.findIndex((p) => !p.isCurrent);
  const focusIdx = active ?? (defaultFocus >= 0 ? defaultFocus : currentIdx);
  const focus = focusIdx >= 0 ? points[focusIdx] : undefined;
  const breakeven = mode === "flex" && focus && current && focus !== current ? flexBreakeven(focus, current) : undefined;
  const hasGray = points.some((p) => !p.meetsMinimum);

  const retireText = (p: ScenarioPoint) => `${p.retire.year} 年 ${p.retire.month} 月`;

  // ---- 结论 ----
  const lines: string[] = [];
  if (focus && current) {
    const diff = current.total - focus.total;
    const money = fmtMoney(Math.abs(diff));
    if (focus === current) {
      lines.push(`${mode === "flex" ? "法定退休" : "缴到退休"}，退休时每月实发约 ${fmtMoney(current.total)}。`);
    } else if (mode === "flex") {
      const gap = Math.abs((focus.ageMonths ?? 0) - (current.ageMonths ?? 0));
      const early = (focus.ageMonths ?? 0) < (current.ageMonths ?? 0);
      lines.push(
        `比法定${early ? "提前" : "推迟"} ${fmtYearsMonths(gap)}退休（${focus.label}，${retireText(focus)}），退休时每月实发${diff > 0 ? "少" : "多"}约 ${money}。` +
          (focus.meetsMinimum ? "" : "但这样缴费年限不够，按月领不了。"),
      );
      // 退休年份不同，实发数字里含了这几年计发基数的上涨；按今天的购买力再给一个对比
      const todayDiff = Math.abs(current.totalToday - focus.totalToday);
      lines.push(`其中一部分是${early ? "早退休时计发基数还没涨上去" : "晚退休时计发基数又涨了几年"}；按今天的购买力比，每月差约 ${fmtMoney(todayDiff)}。`);
    } else {
      lines.push(
        `${focus.label}、到 ${statutoryAge}再领，退休时每月实发约 ${fmtMoney(focus.total)}，比缴到退休${diff > 0 ? "少" : "多"} ${money}。` +
          (focus.meetsMinimum ? "" : "但这样缴费年限不够，按月领不了。"),
      );
    }
  }
  const note =
    mode === "flex"
      ? "弹性提前要满足最低缴费年限，最多提前 3 年且不低于原退休年龄；弹性延迟需本人自愿、单位同意，最多 3 年。"
      : points.some((p) => p.flexCost)
        ? "按灵活就业续交到退休：缴费年限继续增加，续交那几年的缴费指数按你选的基数档次计入；仍须满足最低缴费年限才能按月领。"
        : "停缴后账户余额继续计息，但缴费年限不再增加；仍须满足最低缴费年限才能按月领。";

  // 坐标轴标签太挤时隔 stride 个显示一个（当前方案和选中的点一律显示，附近的让位）
  const stride = Math.max(1, Math.ceil((fs * 3.4) / colW));
  const showAxis = (i: number) =>
    stride === 1 ||
    i === currentIdx ||
    i === focusIdx ||
    (i % stride === 0 && (currentIdx < 0 || Math.abs(i - currentIdx) >= stride) && (focusIdx < 0 || Math.abs(i - focusIdx) >= stride));

  // 金额标注：列宽放得下就全标；放不下只标当前方案、选中柱、首尾柱（互相挨得太近的让位，当前方案优先）
  const labelled = new Set<number>();
  if (colW >= labelW) {
    points.forEach((_, i) => labelled.add(i));
  } else {
    for (const i of [currentIdx, focusIdx, 0, n - 1]) {
      if (i < 0 || labelled.has(i)) continue;
      if ([...labelled].every((j) => Math.abs(i - j) * colW >= labelW)) labelled.add(i);
    }
  }
  const showLabel = (i: number) => labelled.has(i);

  const maxTotal = Math.max(1, ...points.map((p) => p.total));
  const ariaFor = (p: ScenarioPoint) => `${p.label}，退休时每月实发约 ${fmtMoney(p.total)}${!p.meetsMinimum ? "，缴费年限不够" : ""}`;

  return (
    <div ref={boxRef}>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <SeriesDot color="var(--accent)">基础养老金 + 过渡性</SeriesDot>
        <SeriesDot color="var(--series-social)">个人账户</SeriesDot>
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-sm border-[1.5px] border-ink" />
          当前方案
        </span>
      </div>

      {listMode ? (
      <div className="grid gap-1" role="group" aria-label={mode === "flex" ? "不同退休年龄下退休时每月实发养老金" : "不同停缴年龄下退休时每月实发养老金"}>
        {points.map((p, i) => {
          const gray = !p.meetsMinimum;
          const isCur = !!p.isCurrent;
          const isFocus = i === focusIdx;
          const wPersonal = (Math.max(0, p.personal) / maxTotal) * 100;
          const wTop = (Math.max(0, p.basic + p.transitional) / maxTotal) * 100;
          const rowCls = `grid min-h-10 w-full grid-cols-[4.5rem_minmax(0,1fr)_4.75rem] items-center gap-x-2 rounded-lg border px-2 py-1 text-left ${
            isCur ? "border-ink" : "border-transparent"
          } ${isFocus && !staticMode ? "bg-ink/5" : ""}`;
          const inner = (
            <>
              <span className={`text-[13px] leading-tight ${isCur ? "font-semibold text-ink" : "text-muted"}`}>{p.label}</span>
              <span className="flex h-4 min-w-0 overflow-hidden" style={{ opacity: isCur || isFocus ? 1 : 0.72 }}>
                <i className={`block h-full rounded-l-[3px] ${armed ? "transition-[width,margin] duration-(--dur-slow) ease-(--ease-out)" : ""}`} style={{ width: `${wPersonal}%`, background: gray ? GRAY_BOTTOM : "var(--series-social)" }} />
                <i className={`block h-full rounded-r-[3px] ${armed ? "transition-[width,margin] duration-(--dur-slow) ease-(--ease-out)" : ""}`} style={{ width: `${wTop}%`, background: gray ? GRAY_TOP : "var(--accent)", marginLeft: wPersonal > 0 && wTop > 0 ? 1 : 0 }} />
              </span>
              <span className={`whitespace-nowrap text-right text-sm tabular-nums ${gray ? "text-muted" : "text-ink"} ${isCur ? "font-semibold" : ""}`}>{fmtMoney(p.total)}</span>
            </>
          );
          return staticMode ? (
            <div key={p.key} className={rowCls}>
              {inner}
            </div>
          ) : (
            <button key={p.key} type="button" className={`${rowCls} cursor-pointer transition-colors duration-(--dur-fast) active:bg-ink/10`} aria-pressed={isFocus} aria-label={ariaFor(p)} onClick={() => setActive(i)}>
              {inner}
            </button>
          );
        })}
      </div>
      ) : (
      <svg viewBox={`0 0 ${W} ${H}`} className={`w-full select-none ${armed ? "chart-armed" : ""}`} role="group" aria-label={mode === "flex" ? "不同退休年龄下退休时每月实发养老金" : "不同停缴年龄下退休时每月实发养老金"}>
        <line x1={padL} x2={W - padR} y1={base} y2={base} stroke="var(--line)" />
        {points.map((p, i) => {
          const cx = padL + colW * (i + 0.5);
          const x = cx - barW / 2;
          const hPersonal = Math.max(0, p.personal / axisMax) * plotH;
          const hTop = Math.max(0, (p.basic + p.transitional) / axisMax) * plotH;
          const hAll = hPersonal + hTop;
          const gray = !p.meetsMinimum;
          const isCur = !!p.isCurrent;
          const isFocus = i === focusIdx;
          const [l1, l2] = axisLines(p);
          // 金额标注贴着画布边缘时改成靠边对齐，免得被裁掉
          const valueText = fmtMoney(p.total);
          const halfW = (valueText.length * fs * 0.6) / 2;
          const vAnchor = cx - halfW < 0 ? "start" : cx + halfW > W ? "end" : "middle";
          const vX = vAnchor === "start" ? padL : vAnchor === "end" ? W - padR : cx;
          const select = () => setActive(i);
          return (
            <g
              key={p.key}
              className="chart-col"
              opacity={isCur || isFocus ? 1 : 0.62}
              tabIndex={0}
              role="button"
              aria-label={ariaFor(p)}
              style={{ cursor: "pointer", outline: "none" }}
              onMouseEnter={select}
              onFocus={select}
              onClick={select}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  select();
                }
              }}
            >
              <rect x={padL + colW * i} y={0} width={colW} height={H} fill={isFocus ? "#00000008" : "transparent"} />
              {hPersonal > 0 && <rect className="chart-rect" x={x} y={base - hPersonal} width={barW} height={hPersonal} style={{ y: base - hPersonal, height: hPersonal }} fill={gray ? GRAY_BOTTOM : "var(--series-social)"} rx={3} />}
              {hTop > 0 && <rect className="chart-rect" x={x} y={base - hAll} width={barW} height={Math.max(0, hTop - 1.5)} style={{ y: base - hAll, height: Math.max(0, hTop - 1.5) }} fill={gray ? GRAY_TOP : "var(--accent)"} rx={3} />}
              {isCur && <rect className="chart-rect" x={x - 2} y={base - hAll - 2} width={barW + 4} height={hAll + 2} style={{ y: base - hAll - 2, height: hAll + 2 }} fill="none" stroke="var(--ink)" strokeWidth={1.5} rx={4} />}
              {showLabel(i) && (
                <text
                  className="chart-move"
                  x={vX}
                  y={0}
                  textAnchor={vAnchor}
                  fontSize={fs}
                  fill={gray ? "var(--muted)" : "var(--ink)"}
                  fontWeight={isCur ? 600 : 400}
                  style={{ fontVariantNumeric: "tabular-nums", transform: `translateY(${base - hAll - 6 * k}px)` }}
                >
                  {valueText}
                </text>
              )}
              {showAxis(i) && (
                <>
                  <text x={cx} y={base + fs + 4 * k} textAnchor="middle" fontSize={fs} fill={isCur ? "var(--ink)" : "var(--muted)"} fontWeight={isCur ? 600 : 400}>
                    {l1}
                  </text>
                  <text x={cx} y={base + fs * 2 + 5 * k} textAnchor="middle" fontSize={fs} fill={isCur ? "var(--ink)" : "var(--muted)"} fontWeight={isCur ? 600 : 400}>
                    {l2}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
      )}

      {hasGray && <p className="mt-1 text-xs text-muted">灰色 = 缴费年限不够，按月领不了。</p>}

      <div className="mt-3 space-y-1.5">
        {lines.map((t) => (
          <p key={t} className="text-sm leading-relaxed text-ink">
            {t}
          </p>
        ))}
        {!staticMode && focus && focus !== current && (
          <p className="text-xs tabular-nums text-muted">
            {focus.label}：{retireText(focus)}起领，基础 + 过渡性 {fmtMoney(focus.basic + focus.transitional)} + 个人账户 {fmtMoney(focus.personal)} = {fmtMoney(focus.total)}（相当于今天的 {fmtMoney(focus.totalToday)}）。{listMode ? "点一行" : "点柱子"}可以看其他情景。
          </p>
        )}
        <p className="text-xs leading-relaxed text-muted">{note}</p>
      </div>
      {breakeven && focus && current && <FlexBreakevenBox data={breakeven} focusIsEarly={(focus.ageMonths ?? 0) < (current.ageMonths ?? 0)} />}
      {mode === "stop" && focus?.flexCost && <FlexSummary point={focus} cityName={cityName} />}
    </div>
  );
}
