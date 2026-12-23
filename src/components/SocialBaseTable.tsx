"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { CityPreset } from "@/lib/tax";
import { ALL_REAL_CITIES, FEATURED_CITIES, isFeaturedCity, pctLabel, rentAmountOf } from "@/lib/citySeo";
import { fmtMoney } from "@/lib/format";
import { Card, Segmented, Select, TextInput } from "./ui";

type SortMode = "social" | "housing" | "province";

const QUALITY_TEXT: Record<CityPreset["quality"], string> = {
  city: "市级口径",
  province: "全省口径",
  estimated: "估算",
};

export function SocialBaseTable() {
  const [query, setQuery] = useState("");
  const [province, setProvince] = useState("all");
  const [sort, setSort] = useState<SortMode>("social");

  const provinces = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of ALL_REAL_CITIES) {
      if (c.provinceId && c.province && !map.has(c.provinceId)) map.set(c.provinceId, c.province);
    }
    return Array.from(map.entries());
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ALL_REAL_CITIES.filter((c) => {
      if (province !== "all" && c.provinceId !== province) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.province.toLowerCase().includes(q) ||
        c.pinyin.includes(q) ||
        c.initials.includes(q)
      );
    });
    const copy = [...list];
    if (sort === "social") copy.sort((a, b) => b.socialMax - a.socialMax || b.housingMax - a.housingMax);
    else if (sort === "housing") copy.sort((a, b) => b.housingMax - a.housingMax || b.socialMax - a.socialMax);
    return copy;
  }, [query, province, sort]);

  return (
    <div className="app-root mx-auto max-w-6xl space-y-5 px-4 pb-10 pt-4 sm:px-6">
      {/* 热门 30 城快捷入口 */}
      <Card title="热门 30 城税后工资与社保详情" subtitle="点击城市看该市各档月薪税后速查表、五险一金比例与租房扣除">
        <div className="flex flex-wrap gap-2">
          {FEATURED_CITIES.map((c) => (
            <Link
              key={c.id}
              href={`/city/${c.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm text-ink transition-colors duration-(--dur-fast) hover:border-accent hover:bg-accent/5 hover:text-accent-text"
            >
              <span className="font-medium">{c.name}</span>
              <span className="text-xs tabular-nums text-muted">{Math.round(c.socialMax / 100) / 100}万</span>
            </Link>
          ))}
        </div>
      </Card>

      {/* 全国 370 城筛选与总表 */}
      <Card
        title={`全国 ${ALL_REAL_CITIES.length} 城社保与公积金基数总表`}
        subtitle="支持中文、拼音或首字母筛选；点击「算税后」直接带入该城市测算"
      >
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="w-full sm:w-56">
            <TextInput
              ariaLabel="搜索城市名或拼音"
              value={query}
              onChange={setQuery}
              placeholder="搜城市 / 省份 / 拼音（如 hz）"
            />
          </div>
          <div className="w-36">
            <Select aria-label="按省份筛选" value={province} onChange={(e) => setProvince(e.target.value)}>
              <option value="all">全部省份</option>
              {provinces.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:ml-auto">
            <Segmented
              label="排序方式"
              value={sort}
              onChange={setSort}
              options={[
                { value: "social", label: "社保上限" },
                { value: "housing", label: "公积金上限" },
                { value: "province", label: "按省份" },
              ]}
            />
          </div>
        </div>

        <p className="mb-2 text-xs text-muted">
          当前显示 <b className="text-ink">{filtered.length}</b> 个城市（单位：元/月）
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="py-2 pr-3 font-medium">城市</th>
                <th className="py-2 pr-3 text-right font-medium">社保基数（下限–上限）</th>
                <th className="py-2 pr-3 text-right font-medium">公积金基数（下限–上限）</th>
                <th className="py-2 pr-3 text-right font-medium">默认公积金</th>
                <th className="py-2 pr-3 text-right font-medium">租房扣除</th>
                <th className="py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((c) => {
                const featured = isFeaturedCity(c.id);
                return (
                  <tr key={c.id} className="hover:bg-paper/60">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        {featured ? (
                          <Link href={`/city/${c.id}`} className="font-medium text-accent-text hover:underline">
                            {c.name}
                          </Link>
                        ) : (
                          <span className="font-medium text-ink">{c.name}</span>
                        )}
                        {c.province && c.province !== c.name && <span className="text-xs text-muted">{c.province}</span>}
                        <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] text-muted">{QUALITY_TEXT[c.quality]}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-ink">
                      {fmtMoney(c.socialMin)}–{fmtMoney(c.socialMax)}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-ink">
                      {fmtMoney(c.housingMin)}–{fmtMoney(c.housingMax)}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-muted">{pctLabel(c.housingRateDefault)}</td>
                    <td className="py-2.5 pr-3 text-right text-muted">{fmtMoney(rentAmountOf(c.rentTier))}/月</td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <Link href={`/social-insurance?city=${c.id}`} className="text-xs font-medium text-accent-text hover:underline">
                        算税后 →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
