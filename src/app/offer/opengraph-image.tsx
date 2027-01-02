import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";

export const alt = "Offer 税后对比计算器：全年到手与总回报对比";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: "Offer 税后对比",
    title: "总包相同，全年到手可能差几万",
    subtitle: "多份跨城 Offer 并排算清税后现金、双边公积金、签字费与期权总回报",
    metrics: [
      { label: "支持并排", value: "2–3 份 Offer 对比", accent: "blue" },
      { label: "真实总回报", value: "现金 + 双边公积金", accent: "green" },
      { label: "谈薪参考", value: "自动算最优薪奖拆分", accent: "ink" },
    ],
  });
}
