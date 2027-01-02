import type { MetadataRoute } from "next";
import { FEATURED_CITY_IDS } from "@/lib/citySeo";
import { SALARY_MATRIX_TIERS } from "@/lib/salarySeo";
import { SITE_URL } from "@/lib/site";

/** 真实内容更新时间（改内容或更新数据时再改，避免每次请求生成虚假 lastmod） */
const UPDATED_CORE = new Date("2027-01-01");
const UPDATED_PENSION = new Date("2027-01-01");
const UPDATED_CITIES = new Date("2027-01-01");

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, lastModified: UPDATED_CORE, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/bonus`, lastModified: UPDATED_CORE, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/offer`, lastModified: UPDATED_CORE, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/settlement`, lastModified: UPDATED_CORE, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/social-insurance`, lastModified: UPDATED_CORE, changeFrequency: "monthly", priority: 0.85 },
    { url: `${SITE_URL}/social-base`, lastModified: UPDATED_CITIES, changeFrequency: "monthly", priority: 0.85 },
    { url: `${SITE_URL}/pension`, lastModified: UPDATED_PENSION, changeFrequency: "monthly", priority: 0.85 },
    { url: `${SITE_URL}/retirement-age`, lastModified: UPDATED_PENSION, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/pension-base`, lastModified: UPDATED_PENSION, changeFrequency: "monthly", priority: 0.8 },
    ...FEATURED_CITY_IDS.map((id) => ({
      url: `${SITE_URL}/city/${id}`,
      lastModified: UPDATED_CITIES,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...SALARY_MATRIX_TIERS.map((t) => ({
      url: `${SITE_URL}/salary/${t.slug}`,
      lastModified: UPDATED_CITIES,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
