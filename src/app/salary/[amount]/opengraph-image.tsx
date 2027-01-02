import { fmtMoney } from "@/lib/format";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { SALARY_MATRIX_TIERS, buildSalaryMatrix, getSalaryTier } from "@/lib/salarySeo";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

export const dynamicParams = false;
export const alt = `${TAX_YEAR} 月薪全国 30 城税后到手对比`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return SALARY_MATRIX_TIERS.map((t) => ({ amount: t.slug }));
}

export default async function Image({ params }: { params: Promise<{ amount: string }> }) {
  const { amount } = await params;
  const tier = getSalaryTier(amount) ?? SALARY_MATRIX_TIERS[4];
  const summary = buildSalaryMatrix(tier);

  return renderOgCard({
    badge: `${TAX_YEAR} 月薪跨城对比`,
    title: `月薪 ${tier.label}税后到手多少？`,
    subtitle: `全国 30 个主要城市 ${DATA_YEAR} 年度五险一金、月均到手与双边公积金一览`,
    metrics: [
      {
        label: "30 城月均现金到手",
        value: `${fmtMoney(summary.lowestCash.netAvgMonthly)}–${fmtMoney(summary.highestCash.netAvgMonthly)}`,
        accent: "blue",
      },
      {
        label: `总回报最高（${summary.highestPackage.city.name}）`,
        value: `${fmtMoney(summary.highestPackage.netPlusHousingMonthly)} / 月`,
        accent: "green",
      },
      {
        label: "社保上限封顶",
        value: summary.socialCappedCount > 0 ? `${summary.socialCappedCount} 个城市已封顶` : "30 城均未封顶",
        accent: "ink",
      },
    ],
  });
}
