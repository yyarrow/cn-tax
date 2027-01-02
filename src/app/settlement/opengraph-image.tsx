import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { SETTLEMENT_YEAR } from "@/lib/taxYear";

export const alt = `${SETTLEMENT_YEAR} 个税汇算退税计算器`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: `${SETTLEMENT_YEAR} 年度汇算清缴`,
    title: "能退多少税、要不要补税",
    subtitle: "换工作、中间有空档、专项附加平时漏报，一句话说清退补原因",
    metrics: [
      { label: "办理窗口", value: `${SETTLEMENT_YEAR + 1} 年 3–6 月`, accent: "blue" },
      { label: "漏报扣除补报", value: "勾选即算预计退税", accent: "green" },
      { label: "免办条件", value: "补税 ≤ ¥400 免缴", accent: "ink" },
    ],
  });
}
