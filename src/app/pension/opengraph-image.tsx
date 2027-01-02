import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { TAX_YEAR } from "@/lib/taxYear";

export const alt = `${TAX_YEAR} 养老金计算器：延迟退休每月领多少`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: `${TAX_YEAR} 养老金计算器`,
    title: "延迟退休后每月能领多少",
    subtitle: "快速估 + 社保 App 精确算，支持弹性提前/延迟回本年龄与全国 31 省领取对比",
    metrics: [
      { label: "弹性退休", value: "提前/延迟回本年龄", accent: "blue" },
      { label: "异地对比", value: "31 省计发基数折算", accent: "green" },
      { label: "停缴测算", value: "含灵活就业续交对比", accent: "ink" },
    ],
  });
}
