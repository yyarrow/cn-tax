import type { Metadata } from "next";
import { BonusClient } from "@/components/BonusClient";
import { Article, Hero, JsonLd, breadcrumbLd, faqLd, webAppLd } from "@/components/seo";
import { BonusArticle, faq } from "@/content/bonus";
import { TAX_YEAR } from "@/lib/taxYear";

const TITLE = `${TAX_YEAR} 年终奖计算器：单独计税 vs 并入与陷阱`;
const DESCRIPTION = `${TAX_YEAR} 年终奖个税计算器：自动对比单独计税与并入综合所得，标出 36000 / 144000 等陷阱区间，算出最省税的工资与年终奖拆分。`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["年终奖计算器", "年终奖个税", "年终奖单独计税", "年终奖并入综合所得", "年终奖 36000 陷阱", "年终奖陷阱区间", "年终奖税率表"],
  alternates: { canonical: "/bonus" },
  openGraph: { title: TITLE, description: DESCRIPTION, images: [{ url: "/og.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og.png"] },
};

export default function Page() {
  return (
    <>
      <JsonLd data={webAppLd({ name: "年终奖计算器", path: "/bonus", description: DESCRIPTION })} />
      <JsonLd data={faqLd(faq)} />
      <JsonLd data={breadcrumbLd([{ name: "个税规划器", path: "/" }, { name: "年终奖计算器", path: "/bonus" }])} />
      <Hero current="/bonus" title="年终奖计算器" subtitle={`${TAX_YEAR} 年终奖个税 · 对比单独/并入、避开陷阱区间`} />
      <BonusClient />
      <Article title="年终奖个税怎么算：单独计税公式、陷阱区间与最优拆分" current="/bonus">
        <BonusArticle />
      </Article>
    </>
  );
}
