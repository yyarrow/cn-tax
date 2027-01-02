import { FEATURED_CITY_IDS, citySalaryTable, isFeaturedCity, pctLabel } from "@/lib/citySeo";
import { fmtMoney } from "@/lib/format";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/ogCard";
import { getCity } from "@/lib/tax";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

export const dynamicParams = false;
export const alt = `${TAX_YEAR} 城市税后工资与社保基数`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return FEATURED_CITY_IDS.map((id) => ({ id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const city = getCity(isFeaturedCity(id) ? id : "beijing");
  const rows = citySalaryTable(city);
  const r20 = rows.find((r) => r.gross === 20000)!;

  return renderOgCard({
    badge: `${TAX_YEAR} 热门城市速查`,
    title: `${city.name}税后工资与社保基数`,
    subtitle: `${DATA_YEAR} 年度五险一金比例、上下限及 6 千–5 万月薪税后到手速查表`,
    metrics: [
      { label: "社保基数上下限", value: `${fmtMoney(city.socialMin)}–${fmtMoney(city.socialMax)}`, accent: "ink" },
      { label: `公积金上限（${pctLabel(city.housingRateDefault)}）`, value: `${fmtMoney(city.housingMax)} / 月`, accent: "blue" },
      { label: "月薪 2 万月均到手", value: fmtMoney(r20.netAvgMonthly), accent: "green" },
    ],
  });
}
