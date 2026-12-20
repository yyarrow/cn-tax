"use client";

import { useMemo, useRef, useState } from "react";
import { bonusSeparateTax, bonusTrapZones, round2 } from "@/lib/tax";
import { findTrap } from "@/lib/tax/bonus";
import { fmtMoney } from "@/lib/format";
import { useSvgScale } from "@/lib/useSvgScale";

function shortWan(n: number): string {
  if (n === 0) return "0";
  if (n >= 10000) return `${(n / 10000).toLocaleString("zh-CN", { maximumFractionDigits: 1 })}万`;
  return n.toLocaleString("zh-CN");
}

function chooseMaxX(bonus: number): number {
  if (bonus <= 160_000) return 180_000;
  if (bonus <= 320_000) return 360_000;
  if (bonus <= 450_000) return 480_000;
  if (bonus <= 720_000) return 750_000;
  return Math.min(1_500_000, Math.ceil((bonus * 1.15) / 100_000) * 100_000);
}

/**
 * 年终奖「单独计税」税前 vs 税后到手曲线（带 3.6万 / 14.4万 / 30万 等断崖陷阱区）。
 * 支持鼠标和触屏直接拖动游标探索断崖，靠近临界点自动吸附。
 */
export function BonusTrapChart({
  bonus,
  onChangeBonus,
  staticMode = false,
}: {
  bonus: number;
  onChangeBonus?: (next: number) => void;
  staticMode?: boolean;
}) {
  const zones = useMemo(() => bonusTrapZones(), []);
  // 拖动时锁定横轴上限，避免拖过 16 万瞬间坐标轴跳变导致手感漂移
  const [lockedMax, setLockedMax] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const maxX = lockedMax ?? chooseMaxX(bonus);

  const W = 720;
  const H = 220;
  const svgRef = useRef<SVGSVGElement>(null);
  const k = useSvgScale(svgRef, W);
  const fs = 12 * k;
  const padL = 52 * Math.max(1, k * 0.72);
  const padR = 16 * Math.max(1, k * 1.2);
  const padT = 20 * Math.max(1, k * 0.7);
  const padB = 28;

  const netOf = (b: number) => round2(Math.max(0, b - bonusSeparateTax(b)));
  const maxY = Math.max(1, netOf(maxX) * 1.06);
  const sx = (x: number) => padL + (Math.min(maxX, Math.max(0, x)) / maxX) * (W - padL - padR);
  const sy = (y: number) => padT + (1 - Math.min(maxY, Math.max(0, y)) / maxY) * (H - padT - padB);

  const visibleZones = useMemo(() => zones.filter((z) => z.lower < maxX), [zones, maxX]);

  // 构造锯齿折线点：在每个临界点放 (lower, net(lower)) 和 (lower + 1, net(lower + 1)) 画出清晰断崖
  const polyline = useMemo(() => {
    const xs = new Set<number>([0, maxX]);
    for (const z of visibleZones) {
      xs.add(z.lower);
      if (z.lower + 1 <= maxX) xs.add(z.lower + 1);
      if (z.upper <= maxX) xs.add(Math.round(z.upper));
    }
    const sorted = Array.from(xs).sort((a, b) => a - b);
    return sorted.map((x, i) => `${i === 0 ? "M" : "L"}${sx(x).toFixed(1)},${sy(netOf(x)).toFixed(1)}`).join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxX, maxY, visibleZones, padL, padR, padT]);

  const activeBonus = Math.max(0, bonus);
  const activeTax = bonusSeparateTax(activeBonus);
  const activeNet = netOf(activeBonus);
  const activeTrap = activeBonus > 0 ? findTrap(activeBonus) : undefined;

  const clientXToBonus = (clientX: number): number => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return bonus;
    const px = ((clientX - rect.left) / rect.width) * W;
    const raw = Math.max(0, Math.min(maxX, ((px - padL) / (W - padL - padR)) * maxX));
    // 靠近临界点左侧时轻微吸附，方便精确停在 36,000 / 144,000 等安全上限
    const snapRadius = maxX * 0.018;
    for (const z of visibleZones) {
      if (Math.abs(raw - z.lower) <= snapRadius) return z.lower;
    }
    const step = maxX <= 200_000 ? 1000 : 2000;
    return Math.round(raw / step) * step;
  };

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (staticMode || !onChangeBonus) return;
    setLockedMax(maxX);
    setDragging(true);
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
    onChangeBonus(clientXToBonus(ev.clientX));
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !onChangeBonus) return;
    onChangeBonus(clientXToBonus(ev.clientX));
  };

  const endDrag = () => {
    if (!dragging) return;
    setDragging(false);
    setLockedMax(null);
  };

  const yTicks = [0, 0.5, 1].map((f) => f * maxY);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round((f * maxX) / 1000) * 1000);
  const handleX = sx(Math.min(maxX, activeBonus));
  const handleY = sy(netOf(Math.min(maxX, activeBonus)));

  return (
    <div className="space-y-2.5">
      {/* 实时读数条 */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="tabular-nums text-muted">
          年终奖 <b className="font-semibold text-ink">{fmtMoney(activeBonus)}</b> → 单独计税到手{" "}
          <b className="font-semibold text-ink">{fmtMoney(activeNet)}</b>（税 {fmtMoney(activeTax)}）
        </div>
        {activeTrap ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 font-medium tabular-nums text-danger-text">
            陷阱区间 · 比发 {fmtMoney(activeTrap.lower)} 少拿 {fmtMoney(activeTrap.extraTax)}
          </span>
        ) : (
          !staticMode && <span className="text-muted">拖动曲线上的圆点试探断崖</span>
        )}
      </div>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full select-none ${staticMode ? "" : "cursor-ew-resize touch-none"}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          role="img"
          aria-label="年终奖税前金额与单独计税到手金额关系图，红色阴影为多发反而少拿的陷阱区间"
        >
          {/* 陷阱区阴影 */}
          {visibleZones.map((z) => {
            const x1 = sx(z.lower);
            const x2 = sx(Math.min(maxX, z.upper));
            return (
              <g key={z.lower}>
                <rect x={x1} y={padT} width={Math.max(2, x2 - x1)} height={H - padT - padB} fill="rgba(227, 73, 72, 0.14)" />
                <line x1={x1} x2={x1} y1={padT} y2={H - padB} stroke="#e34948" strokeOpacity={0.55} strokeDasharray="3 3" strokeWidth={1} />
                <text x={x1} y={padT - 5} textAnchor="middle" fontSize={fs * 0.92} fill="#b53535">
                  {shortWan(z.lower)}
                </text>
              </g>
            );
          })}

          {/* 水平网格与 Y 轴 */}
          {yTicks.map((t, i) => (
            <g key={i}>
              <line x1={padL} x2={W - padR} y1={sy(t)} y2={sy(t)} stroke="#e5e3dd" strokeWidth={1} />
              <text x={padL - 6} y={sy(t) + 4} textAnchor="end" fontSize={fs} fill="#6b6a64">
                {shortWan(t)}
              </text>
            </g>
          ))}

          {/* X 轴刻度 */}
          {xTicks.map((t, i) => (
            <text key={i} x={sx(t)} y={H - 8} textAnchor="middle" fontSize={fs} fill="#6b6a64">
              {shortWan(t)}
            </text>
          ))}

          {/* 到手锯齿曲线 */}
          <path d={polyline} fill="none" stroke="#16150f" strokeWidth={2.2} strokeLinejoin="round" />

          {/* 当前年终奖位置与拖拽手柄 */}
          {activeBonus <= maxX && (
            <g>
              <line x1={handleX} x2={handleX} y1={padT} y2={H - padB} stroke={activeTrap ? "#e34948" : "#2a78d6"} strokeWidth={1.5} strokeDasharray="3 3" />
              <circle cx={handleX} cy={handleY} r={staticMode ? 5 : dragging ? 8 : 6.5} fill={activeTrap ? "#e34948" : "#2a78d6"} stroke="#fff" strokeWidth={2.5} />
            </g>
          )}
        </svg>
      </div>

      {/* 快捷试探临界点 */}
      {!staticMode && onChangeBonus && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted">试试临界点：</span>
          {[
            { label: "3.6万（安全）", value: 36000 },
            { label: "3.7万（陷阱）", value: 37000, trap: true },
            { label: "14.4万（安全）", value: 144000 },
            { label: "15万（陷阱）", value: 150000, trap: true },
          ].map((preset) => {
            const on = Math.abs(activeBonus - preset.value) < 1;
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() => onChangeBonus(preset.value)}
                className={`rounded-full border px-2.5 py-0.5 tabular-nums transition-colors duration-(--dur-fast) ${
                  on
                    ? preset.trap
                      ? "border-danger bg-danger/10 font-medium text-danger-text"
                      : "border-accent bg-accent/10 font-medium text-accent-text"
                    : "border-line bg-white text-muted hover:border-muted/50 hover:text-ink"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
