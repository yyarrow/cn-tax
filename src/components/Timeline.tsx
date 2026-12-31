"use client";

import { useState } from "react";
import { MONTH_NAMES, type Segment } from "@/lib/tax";

export const SEGMENT_COLORS = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#4a3aa7"];

export function segmentColor(index: number) {
  return SEGMENT_COLORS[index % SEGMENT_COLORS.length];
}

export function Timeline({
  segments,
  currentMonth,
  activeSegmentId,
  onChangeRange,
}: {
  segments: Segment[];
  currentMonth: number;
  /** 交互模式：点选起止月所作用的工作段（缺省取第一段） */
  activeSegmentId?: string;
  /** 传了即可直接点选月份起止（桌面与手机统一两次点选，不与页面上下滚动冲突） */
  onChangeRange?: (segmentId: string, startMonth: number, endMonth: number) => void;
}) {
  const [anchor, setAnchor] = useState<number | null>(null);
  const [hoverMonth, setHoverMonth] = useState<number | null>(null);
  const targetSeg = segments.find((s) => s.id === activeSegmentId) ?? segments[0];
  const interactive = !!onChangeRange && !!targetSeg;

  const previewRange =
    anchor !== null && hoverMonth !== null ? [Math.min(anchor, hoverMonth), Math.max(anchor, hoverMonth)] : null;

  const handleTap = (m: number) => {
    if (!interactive || !targetSeg || !onChangeRange) return;
    if (anchor === null) {
      setAnchor(m);
      return;
    }
    const start = Math.min(anchor, m);
    const end = Math.max(anchor, m);
    onChangeRange(targetSeg.id, start, end);
    setAnchor(null);
    setHoverMonth(null);
  };

  return (
    <div>
      <div className={`grid grid-cols-12 gap-1 ${interactive ? "touch-pan-y select-none" : ""}`}>
        {MONTH_NAMES.map((n, i) => {
          const m = i + 1;
          const covering = segments
            .map((s, idx) => ({ s, idx }))
            .filter(({ s }) => m >= s.startMonth && m <= s.endMonth);
          const isGap = covering.length === 0;
          const isAnchor = anchor === m;
          const inPreview = previewRange !== null && m >= previewRange[0] && m <= previewRange[1];

          const box = (
            <div
              className={`h-8 w-full overflow-hidden rounded-md transition-shadow duration-(--dur-fast) ${
                isGap ? "border border-dashed border-line bg-white" : ""
              } ${isAnchor ? "ring-2 ring-accent ring-offset-1" : inPreview ? "ring-2 ring-accent/40" : ""}`}
            >
              {covering.map(({ idx }) => (
                <div key={idx} className="h-full w-full" style={{ background: segmentColor(idx), height: `${100 / covering.length}%`, opacity: m > currentMonth ? 0.45 : 1 }} />
              ))}
            </div>
          );

          const label = (
            <span className={`whitespace-nowrap text-xs leading-none tracking-tight ${m === currentMonth ? "font-semibold text-ink" : "text-muted"}`}>
              <span className="sm:hidden">{m}</span>
              <span className="hidden sm:inline">{n}</span>
            </span>
          );

          if (!interactive) {
            return (
              <div key={m} className="flex flex-col items-center gap-1" title={isGap ? `${n}：无工作` : covering.map(({ s }) => s.name || "工作").join(" + ")}>
                {box}
                {label}
              </div>
            );
          }

          return (
            <button
              key={m}
              type="button"
              onClick={() => handleTap(m)}
              onMouseEnter={() => anchor !== null && setHoverMonth(m)}
              onMouseLeave={() => setHoverMonth(null)}
              title={anchor === null ? `点击设置${targetSeg?.name || "当前工作"}起止月` : `点击设为结束月（${Math.min(anchor, m)}–${Math.max(anchor, m)} 月）`}
              className="flex flex-col items-center gap-1 rounded-md focus-visible:outline-2 focus-visible:outline-accent"
            >
              {box}
              {label}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {segments.map((s, idx) => (
          <span key={s.id} className="inline-flex items-center gap-1">
            <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: segmentColor(idx) }} />
            {s.name || `工作 ${idx + 1}`}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          <i className="inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-line bg-white" />
          空档（无收入）
        </span>
        {interactive && (
          <span className="text-accent-text">
            {anchor === null
              ? `点月份可直接改「${targetSeg?.name || "工作 1"}」起止月`
              : `已选起点 ${MONTH_NAMES[anchor - 1]}，再点一个结束月`}
          </span>
        )}
        {anchor !== null && (
          <button type="button" onClick={() => setAnchor(null)} className="text-muted underline">
            取消
          </button>
        )}
      </div>
    </div>
  );
}
