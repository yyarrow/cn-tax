import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { TAX_YEAR } from "@/lib/taxYear";

export const alt = `${TAX_YEAR} 年终奖计算器：单独计税 vs 并入与陷阱`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: `${TAX_YEAR} 年终奖计算器`,
    title: "单独计税 vs 并入综合所得",
    subtitle: "可拖拽年终奖陷阱悬崖图，一眼避开多发 1 元少拿上千的断崖区间",
    metrics: [
      { label: "高发陷阱断崖", value: "3.6 万 / 14.4 万 / 30 万", accent: "blue" },
      { label: "单独计税政策", value: "延续至 2027 年底", accent: "green" },
      { label: "额外提供", value: "工资与奖金最优拆分", accent: "ink" },
    ],
  });
}
