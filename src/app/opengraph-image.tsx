import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { TAX_YEAR } from "@/lib/taxYear";

export const alt = `${TAX_YEAR} 个税计算器 · 个税规划器`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: `${TAX_YEAR} 个税计算器`,
    title: "全年到手、汇算退补与年终奖",
    subtitle: "按工作经历算清逐月预扣跳档、五险一金反推与专项附加省税额",
    metrics: [
      { label: "覆盖城市", value: "全国 369 城基数", accent: "ink" },
      { label: "专项附加扣除", value: "实时计算省税额", accent: "green" },
      { label: "特色功能", value: "年终奖与期权规划", accent: "blue" },
    ],
  });
}
