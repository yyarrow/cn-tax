import type { Metadata } from "next";
import { SettlementClient } from "@/components/SettlementClient";
import { Article, Hero, JsonLd, breadcrumbLd, faqLd, webAppLd } from "@/components/seo";
import { SettlementArticle, faq } from "@/content/settlement";
import { SETTLEMENT_YEAR } from "@/lib/taxYear";

const TITLE = `${SETTLEMENT_YEAR} 个税汇算退税计算器：能退多少、要不要补`;
const DESCRIPTION = `${SETTLEMENT_YEAR} 年度个税汇算清缴计算器（${SETTLEMENT_YEAR + 1} 年 3–6 月办理）：按工作经历和空档月份算出退税或补税金额，说明换工作、中间没工作、专项附加没申报时的退补规则。`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["汇算清缴退税", `${SETTLEMENT_YEAR} 年度汇算`, "个税退税", "个税退税怎么算", "换工作补税", "汇算清缴时间", "个税 App 退税"],
  alternates: { canonical: "/settlement" },
  openGraph: { title: TITLE, description: DESCRIPTION, images: [{ url: "/og.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og.png"] },
};

export default function Page() {
  return (
    <>
      <JsonLd data={webAppLd({ name: "汇算清缴退税计算器", path: "/settlement", description: DESCRIPTION })} />
      <JsonLd data={faqLd(faq)} />
      <JsonLd data={breadcrumbLd([{ name: "个税规划器", path: "/" }, { name: "汇算清缴退税计算器", path: "/settlement" }])} />
      <Hero current="/settlement" title="汇算清缴退税计算器" subtitle={`${SETTLEMENT_YEAR} 年度汇算 · 算退税补税与办理步骤`} />
      <SettlementClient />
      <Article title="汇算清缴退税怎么算：谁能退、退多少、什么时候办" current="/settlement">
        <SettlementArticle />
      </Article>
    </>
  );
}
