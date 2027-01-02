import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";

export const alt = "延迟退休年龄计算器：查几岁退休与弹性提前";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: "延迟退休年龄计算器",
    title: "查几岁几月退休、能弹性提前多久",
    subtitle: "按 2025 延迟退休新规，输入出生年月查法定退休时间、最低缴费年限与对照表",
    metrics: [
      { label: "覆盖人群", value: "男 / 女 55 / 女 50", accent: "ink" },
      { label: "弹性区间", value: "最早提前 3 年 / 延迟 3 年", accent: "blue" },
      { label: "最低缴费", value: "15 年逐步提至 20 年", accent: "green" },
    ],
  });
}
