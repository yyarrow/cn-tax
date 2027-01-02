import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Article, Hero, JsonLd, breadcrumbLd, faqLd, webAppLd } from "@/components/seo";
import { FEATURED_CITIES, FEATURED_CITY_IDS, cityFaq, citySalaryTable, isFeaturedCity, pctLabel, peerCities, rentAmountOf } from "@/lib/citySeo";
import { hasSalaryMatrixTier } from "@/lib/salarySeo";
import { fmtMoney, fmtPct } from "@/lib/format";
import { regionForCity } from "@/lib/pension";
import { getCity } from "@/lib/tax";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

export const dynamicParams = false;

export function generateStaticParams() {
  return FEATURED_CITY_IDS.map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!isFeaturedCity(id)) return {};
  const city = getCity(id);
  const rows = citySalaryTable(city);
  const r20 = rows.find((r) => r.gross === 20000)!;
  const title = `${TAX_YEAR} ${city.name}税后工资计算器：社保基数与月薪到手`;
  const description = `${DATA_YEAR} 年${city.name}社保基数 ${city.socialMin.toLocaleString("zh-CN")}–${city.socialMax.toLocaleString("zh-CN")} 元、公积金上限 ${city.housingMax.toLocaleString("zh-CN")} 元（常见 ${pctLabel(city.housingRateDefault)}）。月薪 2 万月均到手约 ${r20.netAvgMonthly.toLocaleString("zh-CN")} 元，附 6 千–5 万速查表与一键测算。`;
  return {
    title: { absolute: title },
    description,
    keywords: [
      `${city.name}税后工资计算器`,
      `${city.name}个税计算器`,
      `${city.name}社保基数 ${DATA_YEAR}`,
      `${city.name}公积金上限`,
      `${city.name}五险一金比例`,
      `${city.name}月薪 2 万到手多少`,
    ],
    alternates: { canonical: `/city/${city.id}` },
    openGraph: { title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isFeaturedCity(id)) notFound();
  const city = getCity(id);
  const rows = citySalaryTable(city);
  const r20 = rows.find((r) => r.gross === 20000)!;
  const faq = cityFaq(city, rows);
  const region = regionForCity(city.id, city.provinceId);
  const peers = peerCities(city, 6);
  const rent = rentAmountOf(city.rentTier);
  const medText = `${pctLabel(city.medicalRate)}${city.medicalFixed > 0 ? ` + ¥${city.medicalFixed}` : ""}`;

  const desc = `${DATA_YEAR} 年${city.name}税后工资与五险一金速查：社保基数 ${fmtMoney(city.socialMin)}–${fmtMoney(city.socialMax)}，公积金上限 ${fmtMoney(city.housingMax)}。`;

  return (
    <>
      <JsonLd data={webAppLd({ name: `${city.name}税后工资与个税计算器`, path: `/city/${city.id}`, description: desc })} />
      <JsonLd data={faqLd(faq)} />
      <JsonLd
        data={breadcrumbLd([
          { name: "个税规划器", path: "/" },
          { name: "各城市社保基数", path: "/social-base" },
          { name: `${city.name}税后工资`, path: `/city/${city.id}` },
        ])}
      />

      <Hero
        current="/social-base"
        title={`${city.name}税后工资与社保基数`}
        subtitle={`${DATA_YEAR} ${city.name}五险一金比例、上下限与月薪到手速查`}
      />

      <div className="app-root mx-auto max-w-6xl space-y-5 px-4 pb-8 pt-4 sm:px-6">
        {/* 一键带入计算器 */}
        <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white p-4 shadow-sm">
          <Link
            href={`/?city=${city.id}`}
            className="inline-flex h-10 items-center rounded-lg bg-accent-text px-4 text-sm font-medium text-white transition-colors hover:bg-[color-mix(in_oklab,var(--accent-text),black_14%)]"
          >
            用{city.name}算全年个税 →
          </Link>
          <Link
            href={`/social-insurance?city=${city.id}`}
            className="inline-flex h-10 items-center rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:bg-paper"
          >
            算{city.name}月薪到手 / 反推五险一金
          </Link>
          <Link
            href={`/bonus?city=${city.id}`}
            className="inline-flex h-10 items-center rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:bg-paper"
          >
            算{city.name}年终奖
          </Link>
          <Link
            href={`/pension?city=${city.id}`}
            className="inline-flex h-10 items-center rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink transition-colors hover:bg-paper"
          >
            算{city.name}养老金
          </Link>
        </section>

        {/* 核心参数一览 */}
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              {city.name} {DATA_YEAR} 年度五险一金与扣除标准
            </h2>
            <span className="text-xs text-muted">
              {city.province && city.province !== city.name ? `${city.province} · ` : ""}市级公布口径
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line p-3.5">
              <div className="text-xs text-muted">社保缴费基数</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {fmtMoney(city.socialMin)}–{fmtMoney(city.socialMax)}
              </div>
              <div className="mt-1 text-xs text-muted">
                养老 {pctLabel(city.pensionRate)} · 医疗 {medText} · 失业 {pctLabel(city.unemploymentRate)}
              </div>
            </div>
            <div className="rounded-xl border border-line p-3.5">
              <div className="text-xs text-muted">公积金缴存基数</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {fmtMoney(city.housingMin)}–{fmtMoney(city.housingMax)}
              </div>
              <div className="mt-1 text-xs text-muted">常见个人比例 {pctLabel(city.housingRateDefault)}（单位等额配缴）</div>
            </div>
            <div className="rounded-xl border border-line p-3.5">
              <div className="text-xs text-muted">住房租金个税扣除</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-ink">{fmtMoney(rent)} / 月</div>
              <div className="mt-1 text-xs text-muted">
                第 {city.rentTier} 档标准 · 全年税前扣 {fmtMoney(rent * 12)}
              </div>
            </div>
            <div className="rounded-xl border border-line p-3.5">
              <div className="text-xs text-muted">退休养老金计发基数</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {region ? `${fmtMoney(region.base.value)} / 月` : "按省计发"}
              </div>
              <div className="mt-1 text-xs text-muted">
                {region ? `${region.name} ${region.base.year} 年度` : "以退休地社保公布为准"}
              </div>
            </div>
          </div>
          {city.note && <p className="mt-3 text-xs leading-relaxed text-muted">补充口径：{city.note}</p>}
        </section>

        {/* 各档月薪税后速查表（纯 SSR HTML） */}
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              {TAX_YEAR} 年{city.name}月薪税后到手速查表（6 千–5 万）
            </h2>
            <span className="text-xs text-muted">
              按{city.name}参考基数、公积金 {pctLabel(city.housingRateDefault)}、全年 12 个月且未计专项附加扣除测算
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-sm tabular-nums">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 pr-3 font-medium">税前月薪</th>
                  <th className="py-2 pr-3 text-right font-medium">个人五险一金</th>
                  <th className="py-2 pr-3 text-right font-medium">双边公积金</th>
                  <th className="py-2 pr-3 text-right font-medium">月均个税</th>
                  <th className="py-2 pr-3 text-right font-medium">月均到手</th>
                  <th className="py-2 pr-3 text-right font-medium">1 月 → 12 月到手</th>
                  <th className="py-2 pr-3 text-right font-medium">全年到手</th>
                  <th className="py-2 text-right font-medium">综合税负</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.gross} className="hover:bg-paper/60">
                    <td className="py-2.5 pr-3 font-medium text-ink">
                      {hasSalaryMatrixTier(r.gross) ? (
                        <Link href={`/salary/${r.gross}`} className="hover:text-accent-text hover:underline" title={`查看月薪 ${fmtMoney(r.gross)} 全国 30 城到手对比`}>
                          {fmtMoney(r.gross)}
                        </Link>
                      ) : (
                        fmtMoney(r.gross)
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-muted">−{fmtMoney(r.socialMonthly)}</td>
                    <td className="py-2.5 pr-3 text-right text-good-text">+{fmtMoney(r.housingBilateral)}</td>
                    <td className="py-2.5 pr-3 text-right text-muted">−{fmtMoney(r.taxAvgMonthly)}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold text-ink">{fmtMoney(r.netAvgMonthly)}</td>
                    <td className="py-2.5 pr-3 text-right text-xs text-muted">
                      {fmtMoney(r.netJan)} → {fmtMoney(r.netDec)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-medium text-ink">{fmtMoney(r.netAnnual)}</td>
                    <td className="py-2.5 text-right text-muted">{fmtPct(r.effectiveRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            提示：若有租房（{fmtMoney(rent)}/月）、赡养老人（最高 ¥3,000/月）或子女教育等专项附加扣除，实际个税会更低、到手更高；点上方「用{city.name}算全年个税」即可勾选扣除精确计算。
          </p>
        </section>

        {/* 相关城市与全量总表内链 */}
        <section className="rounded-2xl border border-line bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">对比其他城市税后工资与社保基数</h2>
            <Link href="/social-base" className="text-xs font-medium text-accent-text hover:underline">
              查看全国 369 城基数总表 →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {peers.map((p) => (
              <Link
                key={p.id}
                href={`/city/${p.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs text-ink transition-colors hover:border-accent hover:bg-accent/5 hover:text-accent-text"
              >
                <span className="font-medium">{p.name}</span>
                <span className="tabular-nums text-muted">社保上限 {fmtMoney(p.socialMax)}</span>
              </Link>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-xs text-muted">
            <span className="font-medium text-ink">更多热门城市：</span>
            {FEATURED_CITIES.filter((c) => c.id !== city.id && !peers.some((p) => p.id === c.id)).map((c) => (
              <Link key={c.id} href={`/city/${c.id}`} className="hover:text-accent-text hover:underline">
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      </div>

      <Article title={`${TAX_YEAR} 年${city.name}税后工资与五险一金怎么算`} current="/social-base">
        <p>
          在{city.name}工作，每月实际到手的工资 = 税前月薪 − 个人五险一金 − 当月累计预扣个税。以税前月薪 20,000 元、公积金按{city.name}常见的{" "}
          <strong>{pctLabel(city.housingRateDefault)}</strong> 为例，每月扣除个人五险一金约{" "}
          <strong>{fmtMoney(r20.socialMonthly)}</strong>（同时单位另配缴等额公积金，双边合计{" "}
          <strong>{fmtMoney(r20.housingBilateral)}/月</strong> 进个人公积金账户）；全年累计个税约{" "}
          <strong>{fmtMoney(r20.annualTax)}</strong>，全年净到手约 <strong>{fmtMoney(r20.netAnnual)}</strong>。
        </p>
        <h2>为什么{city.name} 1 月到手比 12 月多</h2>
        <p>
          全国工资个税统一采用<strong>累计预扣法</strong>：年初累计应纳税所得额较低，适用 3% 低档税率，随着月份累加跨入 10%、20% 档位，下半年每月预扣税会逐步升高。以{city.name}月薪 20,000 元为例，1 月到手约{" "}
          {fmtMoney(r20.netJan)}，到 12 月到手约 {fmtMoney(r20.netDec)}，并非工资被多扣，而是累进税率正常跳档。
        </p>
        <h2>{city.name}高薪封顶线：超过 {fmtMoney(city.socialMax)} 怎么算</h2>
        <p>
          {city.name}当前社保缴费基数上限为 <strong>{fmtMoney(city.socialMax)}/月</strong>，公积金基数上限为{" "}
          <strong>{fmtMoney(city.housingMax)}/月</strong>。月薪超过对应上限后，个人五险一金扣款封顶不再增加，因此高薪段的边际变化主要来自个税税率档位。如果你在对比{city.name}与其他城市的 Offer，可以用{" "}
          <Link href="/offer">Offer 税后对比</Link> 直接算清全年到手与双边公积金总回报。
        </p>
        <h2>{city.name}常见问题</h2>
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
