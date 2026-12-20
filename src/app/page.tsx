import { ClientApp } from "@/components/ClientApp";
import { Article, Hero, JsonLd, faqLd, webAppLd } from "@/components/seo";
import { RateTableArticle, faq } from "@/content/rate-table";
import { TAX_YEAR } from "@/lib/taxYear";

export default function Page() {
  return (
    <>
      <JsonLd data={webAppLd()} />
      <JsonLd data={faqLd(faq)} />
      <Hero current="/" title="个税规划器" subtitle={`${TAX_YEAR} 个税计算器 · 算全年到手、汇算退补与年终奖`} />
      <ClientApp />
      <Article title={`${TAX_YEAR} 年个人所得税怎么算：税率表、累计预扣法与专项附加扣除`} current="/">
        <RateTableArticle />
      </Article>
    </>
  );
}
