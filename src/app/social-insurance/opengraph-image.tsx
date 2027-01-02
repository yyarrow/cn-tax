import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

export const alt = `${TAX_YEAR} 税后工资计算器：五险一金与到手反推`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    badge: `${TAX_YEAR} 税后工资计算器`,
    title: "算月薪到手，或反推五险一金",
    subtitle: `内置全国 369 城 ${DATA_YEAR} 年度社保与公积金基数上下限，一眼看清个人与双边入账`,
    metrics: [
      { label: "城市基数", value: "369 城参考上下限", accent: "blue" },
      { label: "工资条反推", value: "填到手反推真实基数", accent: "green" },
      { label: "逐月对比", value: "1 月到 12 月变化", accent: "ink" },
    ],
  });
}
