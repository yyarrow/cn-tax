import { ALL_REAL_CITIES } from "@/lib/citySeo";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { DATA_YEAR } from "@/lib/taxYear";

export const alt = `${DATA_YEAR} 全国各城市社保与公积金基数上下限一览表`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: `${DATA_YEAR} 全国社保基数总表`,
    title: `全国 ${ALL_REAL_CITIES.length} 城社保与公积金上下限`,
    subtitle: "按省筛选、搜索城市，速查社保封顶线、公积金上限与常见个人缴存比例",
    metrics: [
      { label: "覆盖城市", value: `全国 ${ALL_REAL_CITIES.length} 座城市`, accent: "ink" },
      { label: "热门速查", value: "30 城独立月薪速查表", accent: "blue" },
      { label: "数据口径", value: `${DATA_YEAR} 年度参考标准`, accent: "green" },
    ],
  });
}
