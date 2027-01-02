import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Article, Hero, JsonLd, breadcrumbLd, faqLd, webAppLd } from "@/components/seo";
import { pctLabel } from "@/lib/citySeo";
import { fmtMoney, fmtPct } from "@/lib/format";
import { SALARY_MATRIX_TIERS, buildSalaryMatrix, getSalaryTier, salaryTierFaq } from "@/lib/salarySeo";
import { DATA_YEAR, TAX_YEAR } from "@/lib/taxYear";

export const dynamicParams = false;

export function generateStaticParams() {
  return SALARY_MATRIX_TIERS.map((t) => ({ amount: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ amount: string }> }): Promise<Metadata> {
  const { amount } = await params;
  const tier = getSalaryTier(amount);
  if (!tier) return {};
  const summary = buildSalaryMatrix(tier);
  const bj = summary.rows.find((r) => r.city.id === "beijing")!;
  const sh = summary.rows.find((r) => r.city.id === "shanghai")!;
  const title = `${TAX_YEAR} 月薪 ${tier.label}税后多少？全国 30 城到手对比`;
  const description = `${TAX_YEAR} 年税前月薪 ${tier.label}（${tier.amount.toLocaleString("zh-CN")} 元）全国 30 城税后工资对比：月均到手 ${summary.lowestCash.netAvgMonthly.toLocaleString("zh-CN")}–${summary.highestCash.netAvgMonthly.toLocaleString("zh-CN")} 元（北京约 ${bj.netAvgMonthly.toLocaleString("zh-CN")} 元、上海约 ${sh.netAvgMonthly.toLocaleString("zh-CN")} 元），含双边公积金与个税明细。`;
  return {
    title: { absolute: title },
    description,
    keywords: [
      `月薪${tier.label}税后多少`,
      `月薪${tier.amount}到手多少`,
      `工资${tier.label}交多少税`,
      `${TAX_YEAR} 税后工资对比`,
      `月薪${tier.label}五险一金`,
      "各城市税后工资对比",
    ],
    alternates: { canonical: `/salary/${tier.slug}` },
    openGraph: { title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SalaryTierPage({ params }: { params: Promise<{ amount: string }> }) {
  const { amount } = await params;
  const tier = getSalaryTier(amount);
  if (!tier) notFound();

  const summary = buildSalaryMatrix(tier);
  const { rows, highestCash, lowestCash, highestPackage, socialCappedCount, housingCappedCount, rentTaxSaved, elderlyTaxSaved } = summary;
  const faq = salaryTierFaq(summary);
  const cashGap = highestCash.netAvgMonthly - lowestCash.netAvgMonthly;

  const desc = `${TAX_YEAR} 年税前月薪 ${tier.label} 在全国 30 个主要城市的税后工资、五险一金、双边公积金与个税对比。`;

  return (
    <>
      <JsonLd data={webAppLd({ name: `月薪 ${tier.label} 全国税后工资对比`, path: `/salary/${tier.slug}`, description: desc })} />
      <JsonLd data={faqLd(faq)} />
      <JsonLd
        data={breadcrumbLd([
          { name: "个税规划器", path: "/" },
          { name: "税后工资计算器", path: "/social-insurance" },
          { name: `月薪 ${tier.label} 税后对比`, path: `/salary/${tier.slug}` },
        ])}
      />

      <Hero
        current="/social-insurance"
        title={`月薪 ${tier.label}税后到手多少`}
        subtitle={`${TAX_YEAR} 全国 30 城五险一金、月均到手与双边公积金对比`}
      />

      <div className="app-root mx-auto max-w-6xl space-y-5 px-4 pb-8 pt-4 sm:px-6">
        {/* 月薪档位切换 + 一键进入计算器 */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5" aria-label="切换月薪档位">
            <span className="mr-1 text-xs font-medium text-muted">切换月薪：</span>
            {SALARY_MATRIX_TIERS.map((t) => {
              const active = t.slug === tier.slug;
              return (
                <Link
                  key={t.slug}
                  href={`/salary/${t.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-colors ${
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-line bg-white text-ink hover:border-accent hover:text-accent-text"
                  }`}
                >
                  {t.label}
                </Link>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/social-insurance"
              className="inline-flex h-9 items-center rounded-lg bg-accent-text px-3.5 text-xs font-medium text-white transition-colors hover:bg-[color-mix(in_oklab,var(--accent-text),black_14%)]"
            >
              按自己工资精确算 →
            </Link>
            <Link
              href="/offer"
              className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink transition-colors hover:bg-paper"
            >
              跨城 Offer 对比
            </Link>
          </div>
        </section>

        {/* 核心摘要卡片 */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="text-xs text-muted">30 城月均现金到手</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-ink">
              {fmtMoney(lowestCash.netAvgMonthly)}–{fmtMoney(highestCash.netAvgMonthly)}
            </div>
            <div className="mt-1 text-xs text-muted">
              最高 {highestCash.city.name} · 最低 {lowestCash.city.name}（差 {fmtMoney(cashGap)}/月）
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="text-xs text-muted">现金 + 双边公积金最高</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-good-text">
              {fmtMoney(highestPackage.netPlusHousingMonthly)} / 月
            </div>
            <div className="mt-1 text-xs text-muted">
              {highestPackage.city.name}（含双边公积金 {fmtMoney(highestPackage.housingBilateral)}）
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="text-xs text-muted">五险一金上限封顶</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-ink">
              {socialCappedCount > 0 || housingCappedCount > 0
                ? `${socialCappedCount} 城社保 / ${housingCappedCount} 城公积金`
                : "30 城均未封顶"}
            </div>
            <div className="mt-1 text-xs text-muted">
              {socialCappedCount > 0
                ? `月薪 ${tier.label} 已超部分城市 300% 社平封顶线`
                : `月薪 ${tier.label} 按实际工资足额缴纳五险一金`}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <div className="text-xs text-muted">专项附加扣除省税参考</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-accent-text">
              +{fmtMoney(rentTaxSaved)} ～ {fmtMoney(elderlyTaxSaved)} / 年
            </div>
            <div className="mt-1 text-xs text-muted">租房 ¥1,500/月 或 独生赡养 ¥3,000/月（北京参考）</div>
          </div>
        </section>

        {/* 全国 30 城纯 SSR 对比表 */}
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              {TAX_YEAR} 年税前月薪 {fmtMoney(tier.amount)} 全国 30 城税后工资一览
            </h2>
            <span className="text-xs text-muted">
              按各地 {DATA_YEAR} 参考基数与常见公积金比例、全年 12 个月未计专项附加测算，按月均现金到手排序
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[50rem] text-sm tabular-nums">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 pr-3 font-medium">城市</th>
                  <th className="py-2 pr-3 text-right font-medium">常见公积金</th>
                  <th className="py-2 pr-3 text-right font-medium">个人五险一金</th>
                  <th className="py-2 pr-3 text-right font-medium">月均个税</th>
                  <th className="py-2 pr-3 text-right font-medium">月均现金到手</th>
                  <th className="py-2 pr-3 text-right font-medium">双边公积金</th>
                  <th className="py-2 pr-3 text-right font-medium">现金+公积金</th>
                  <th className="py-2 pr-3 text-right font-medium">1 月 → 12 月</th>
                  <th className="py-2 text-right font-medium">测算</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.city.id} className="hover:bg-paper/60">
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link href={`/city/${r.city.id}`} className="font-medium text-ink hover:text-accent-text hover:underline">
                          {r.city.name}
                        </Link>
                        {r.socialCapped && (
                          <span className="rounded bg-paper px-1.5 py-0.5 text-[10px] text-muted ring-1 ring-line">社保封顶</span>
                        )}
                        {r.housingCapped && (
                          <span className="rounded bg-paper px-1.5 py-0.5 text-[10px] text-muted ring-1 ring-line">公积金封顶</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-muted">{pctLabel(r.city.housingRateDefault)}</td>
                    <td className="py-2.5 pr-3 text-right text-muted">−{fmtMoney(r.socialMonthly)}</td>
                    <td className="py-2.5 pr-3 text-right text-muted">−{fmtMoney(r.taxAvgMonthly)}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold text-ink">{fmtMoney(r.netAvgMonthly)}</td>
                    <td className="py-2.5 pr-3 text-right text-good-text">+{fmtMoney(r.housingBilateral)}</td>
                    <td className="py-2.5 pr-3 text-right font-medium text-ink">{fmtMoney(r.netPlusHousingMonthly)}</td>
                    <td className="py-2.5 pr-3 text-right text-xs text-muted">
                      {fmtMoney(r.netJan)} → {fmtMoney(r.netDec)}
                    </td>
                    <td className="py-2.5 text-right text-xs">
                      <Link href={`/?city=${r.city.id}`} className="font-medium text-accent-text hover:underline">
                        精确算 →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            说明：表格按各地常见默认公积金比例计算（如上海基本 7%、北京/杭州/南京 12%、广州/深圳 5%–12% 取常见口径），且不含年终奖与专项附加扣除。实际公司缴存比例可在 5%–12% 间浮动，点城市右侧「精确算」可自定义比例与扣除项。
          </p>
        </section>
      </div>

      <Article title={`${TAX_YEAR} 年月薪 ${tier.label} 税后工资解析：城市差异、封顶线与省税空间`} current="/social-insurance">
        <p>
          税前月薪 <strong>{fmtMoney(tier.amount)}</strong>（全年税前 <strong>{fmtMoney(tier.amount * 12)}</strong>，不含年终奖），在全国 30 个主要城市的月均现金到手分布在{" "}
          <strong>{fmtMoney(lowestCash.netAvgMonthly)}</strong>（{lowestCash.city.name}）至{" "}
          <strong>{fmtMoney(highestCash.netAvgMonthly)}</strong>（{highestCash.city.name}）之间，综合个税税负约为{" "}
          <strong>{fmtPct(lowestCash.effectiveRate)}–{fmtPct(highestCash.effectiveRate)}</strong>。
        </p>
        <h2>为什么同月薪 {tier.label}，看「现金 + 双边公积金」更真实</h2>
        <p>
          很多人只看打卡现金，会觉得公积金比例高的城市到手更少。实际上，公积金不仅税前免税，而且<strong>单位会等额配缴一份</strong>直接进入你的个人账户，买房、租房或离职提取都能变现。以月薪 {tier.label} 为例，{highestPackage.city.name} 的「现金 + 双边公积金」合计达到{" "}
          <strong>{fmtMoney(highestPackage.netPlusHousingMonthly)}/月</strong>，跨城谈薪时建议把两笔钱加在一起对比（可直接用{" "}
          <Link href="/offer">Offer 税后对比</Link> 自动核算全年总回报）。
        </p>
        <h2>月薪 {tier.label} 的专项附加扣除怎么省税</h2>
        <p>
          在累计预扣法下，税前每多报 1,000 元专项附加扣除，省下的税额 = 1,000 × 你的边际税率档位。在月薪 {tier.label} 档，仅靠租房（¥1,500/月）全年可少交约{" "}
          <strong>{fmtMoney(rentTaxSaved)}</strong>，叠加独生子女赡养老人（¥3,000/月）可少交约{" "}
          <strong>{fmtMoney(elderlyTaxSaved)}</strong>。如果平时漏报，次年 3–6 月可在{" "}
          <Link href="/settlement">汇算清缴退税计算器</Link> 里补报退回。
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
