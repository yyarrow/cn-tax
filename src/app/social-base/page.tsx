import type { Metadata } from "next";
import Link from "next/link";
import { Article, Hero, JsonLd, breadcrumbLd, faqLd } from "@/components/seo";
import { SocialBaseTable } from "@/components/SocialBaseTable";
import { ALL_REAL_CITIES } from "@/lib/citySeo";
import { DATA_YEAR } from "@/lib/taxYear";

const TITLE = `${DATA_YEAR} 全国各城市社保与公积金基数上下限一览表`;
const DESCRIPTION = `全国 ${ALL_REAL_CITIES.length} 个城市 ${DATA_YEAR} 年社保缴费基数上下限、住房公积金基数上限与比例速查，按城市一键算税后工资。`;

const topSocial = [...ALL_REAL_CITIES].sort((a, b) => b.socialMax - a.socialMax)[0];
const topHousing = [...ALL_REAL_CITIES].sort((a, b) => b.housingMax - a.housingMax)[0];

const faq = [
  {
    q: `${DATA_YEAR} 年哪个城市的社保基数上限最高？`,
    a: `按现行公布口径，${topSocial.name}社保缴费基数上限最高，为 ${topSocial.socialMax.toLocaleString("zh-CN")} 元/月（下限 ${topSocial.socialMin.toLocaleString("zh-CN")} 元/月）。公积金缴存基数上限最高的是 ${topHousing.name}，为 ${topHousing.housingMax.toLocaleString("zh-CN")} 元/月。`,
  },
  {
    q: "社保缴费基数和公积金基数每年什么时候调整？",
    a: "全国绝大多数城市在每年 7 月 1 日前后根据上年度城镇单位就业人员平均工资（社平工资）调整一次：下限一般为社平工资的 60%，上限为 300%。部分省份（如广东、江苏等）可能在年中或次年 1 月执行新基数。",
  },
  {
    q: "月薪超过社保基数上限后，五险一金怎么扣？",
    a: "社保个人缴费基数按当地上限封顶，超出上限的工资部分不再多扣养老、医疗和失业保险。公积金同样按当地公积金基数上限封顶，超出部分一般不计入免税缴存基数。",
  },
  {
    q: "表里标注的「市级口径」「全省口径」「估算」有什么区别？",
    a: "「市级口径」为该城市单独公布的社保或公积金上下限；「全省口径」表示社保采用全省统一社平标准；「估算」表示未查到当年公开文件时按当地最低工资与省均推算，实际扣款请以工资条为准。",
  },
];

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: [
    `${DATA_YEAR} 社保基数上下限`,
    "各城市社保基数一览表",
    `${DATA_YEAR} 公积金基数上限`,
    "北京社保基数",
    "上海社保基数",
    "深圳公积金上限",
    "全国社保缴费基数",
  ],
  alternates: { canonical: "/social-base" },
  openGraph: { title: TITLE, description: DESCRIPTION, images: [{ url: "/og.png", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og.png"] },
};

export default function Page() {
  return (
    <>
      <JsonLd data={faqLd(faq)} />
      <JsonLd data={breadcrumbLd([{ name: "个税规划器", path: "/" }, { name: "各城市社保基数", path: "/social-base" }])} />
      <Hero
        current="/social-base"
        title="各城市社保与公积金基数一览"
        subtitle={`全国 ${ALL_REAL_CITIES.length} 城 ${DATA_YEAR} 年度参考基数 · 查上下限与一键算税后`}
      />
      <SocialBaseTable />
      <Article title={`${DATA_YEAR} 年社保与公积金缴费基数怎么定、为什么不同城市到手差这么多`} current="/social-base">
        <p>
          同样是税前月薪 20,000 元，在不同城市每月到手可能差上千元。核心差异不在个税税率（全国统一 7 级累进），而在于<strong>各城市的社保和公积金缴费基数上下限与缴存比例</strong>。比如上海默认基本公积金 7%，而北京、杭州、南京常见 12%；深圳公积金上限达 {topHousing.housingMax.toLocaleString("zh-CN")} 元，对高薪人群的税前扣除空间和双边入账影响很大。
        </p>
        <h2>社保基数上下限怎么来的</h2>
        <p>
          企业职工基本养老保险缴费基数统一按上年度全省全口径城镇单位就业人员平均工资的 <strong>60% 作为下限、300% 作为上限</strong>。如果你的实际月薪低于下限，按最低基数缴；在上下限之间，按实际月薪缴；高于上限，则按上限封顶缴纳。
        </p>
        <h2>为什么建议查清所在城市基数再谈 Offer</h2>
        <p>
          跨城看 Offer 时，不能只看税前总包，还要结合当地社保封顶线、公积金比例和双边入账金额一起看。你可以直接用{" "}
          <Link href="/offer">Offer 税后对比</Link> 并排比较不同城市的全年到手与总回报，或用{" "}
          <Link href="/social-insurance">税后工资计算器</Link> 从工资条到手金额反推公司是否按足额基数给你缴社保。
        </p>
        <h2>常见问题</h2>
        {faq.map((f) => (
          <div key={f.q}>
            <h3>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}
      </Article>
    </>
  );
}
