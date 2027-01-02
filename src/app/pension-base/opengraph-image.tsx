import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { DATA_YEAR } from "@/lib/taxYear";

export const alt = `${DATA_YEAR} 各省养老金计发基数一览表`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: `${DATA_YEAR} 养老金计发基数`,
    title: "全国 31 省养老金计发基数一览",
    subtitle: "按最新公布标准降序排列，看同样缴费记录换个城市退休每月差多少",
    metrics: [
      { label: "覆盖范围", value: "31 省及主要城市", accent: "ink" },
      { label: "核心用途", value: "基础养老金计算基数", accent: "blue" },
      { label: "异地对比", value: "一键带入养老金计算", accent: "green" },
    ],
  });
}
