import type { Metadata } from "next";
import { SalaryClient } from "@/components/SalaryClient";
import { Article, Hero, JsonLd, breadcrumbLd, faqLd, webAppLd } from "@/components/seo";
import { SocialInsuranceArticle, faq } from "@/content/social-insurance";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

const TITLE = `${TAX_YEAR} 税后工资计算器：五险一金与到手反推`;
const DESCRIPTION = `税后工资与五险一金计算器：填税前月薪和某月到手，反推五险一金个人缴纳额，支持全国 300 多个城市 ${DATA_YEAR} 年社保、公积金基数上下限。`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["税后工资计算器", "五险一金计算器", "五险一金个人缴纳比例", `社保基数上限 ${DATA_YEAR}`, "公积金比例 12%", "到手工资反推", "税前税后工资"],
  alternates: { canonical: "/social-insurance" },
  openGraph: { title: TITLE, description: DESCRIPTION, images: [{ url: "/og.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og.png"] },
};

export default function Page() {
  return (
    <>
      <JsonLd data={webAppLd({ name: "税后工资计算器", path: "/social-insurance", description: DESCRIPTION })} />
      <JsonLd data={faqLd(faq)} />
      <JsonLd data={breadcrumbLd([{ name: "个税规划器", path: "/" }, { name: "税后工资计算器", path: "/social-insurance" }])} />
      <Hero current="/social-insurance" title="税后工资计算器" subtitle="全国 300+ 城社保基数 · 算月薪到手或反推五险一金" />
      <SalaryClient />
      <Article title="五险一金个人缴纳比例、社保基数上限与到手工资反推" current="/social-insurance">
        <SocialInsuranceArticle />
      </Article>
    </>
  );
}
