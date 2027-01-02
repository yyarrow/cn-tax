import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE_NAME } from "@/lib/site";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png";

export interface OgMetric {
  label: string;
  value: string;
  accent?: "blue" | "green" | "ink";
}

export interface OgCardProps {
  badge: string;
  title: string;
  subtitle: string;
  metrics: OgMetric[];
  footerNote?: string;
}

const FONT_CACHE = new Map<string, Promise<ArrayBuffer | null>>();

let logoPromise: Promise<string | null> | undefined;
function getLogoDataUrl(): Promise<string | null> {
  if (!logoPromise) {
    logoPromise = readFile(join(process.cwd(), "public/logo.png"), "base64")
      .then((b64) => `data:image/png;base64,${b64}`)
      .catch(() => null);
  }
  return logoPromise;
}

function uniqueChars(text: string): string {
  return Array.from(new Set(text.replace(/\s+/g, ""))).sort().join("");
}

/**
 * 按当前卡片实际出现的字符向 Google Fonts 请求精确子集 TTF（通常仅 15–30KB）。
 * 构建期静态生成时仅请求一次并缓存在内存；网络不可用时平滑降级为默认字体。
 */
function loadNotoSansSC(text: string, weight: 500 | 700): Promise<ArrayBuffer | null> {
  const chars = uniqueChars(text);
  if (!chars) return Promise.resolve(null);
  const key = `${weight}:${chars}`;
  const cached = FONT_CACHE.get(key);
  if (cached) return cached;

  const p = (async () => {
    try {
      const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@${weight}&text=${encodeURIComponent(chars)}`;
      const cssRes = await fetch(cssUrl, {
        headers: {
          // 刻意不声明 woff2，让 Google Fonts 返回 Satori 支持的 truetype (.ttf)
          "User-Agent": "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!cssRes.ok) return null;
      const css = await cssRes.text();
      const match = css.match(/src:\s*url\(([^)]+)\)\s*format\('truetype'\)/);
      if (!match?.[1]) return null;
      const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(8000) });
      if (!fontRes.ok) return null;
      return await fontRes.arrayBuffer();
    } catch {
      return null;
    }
  })();

  FONT_CACHE.set(key, p);
  return p;
}

function metricColor(accent?: OgMetric["accent"]): string {
  if (accent === "blue") return "#1b5db0";
  if (accent === "green") return "#0a6d46";
  return "#16150f";
}

export async function renderOgCard({
  badge,
  title,
  subtitle,
  metrics,
  footerNote = "免费 · 纯本地计算不上传",
}: OgCardProps): Promise<ImageResponse> {
  const allText = [SITE_NAME, badge, title, subtitle, footerNote, "tax.warmbeing.com", ...metrics.flatMap((m) => [m.label, m.value])].join("");
  const [fontBold, fontMedium, logoSrc] = await Promise.all([
    loadNotoSansSC(allText, 700),
    loadNotoSansSC(allText, 500),
    getLogoDataUrl(),
  ]);

  const fonts: NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"] = [];
  if (fontMedium) fonts.push({ name: "NotoSansSC", data: fontMedium, style: "normal", weight: 500 });
  if (fontBold) fonts.push({ name: "NotoSansSC", data: fontBold, style: "normal", weight: 700 });

  const titleFontSize = title.length > 18 ? 46 : title.length > 14 ? 52 : 58;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#f6f5f2",
          padding: "36px 42px",
          fontFamily: fonts.length > 0 ? "NotoSansSC, sans-serif" : "sans-serif",
          color: "#16150f",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#ffffff",
            borderRadius: 28,
            border: "2px solid #e5e3dd",
            padding: "44px 52px",
            position: "relative",
          }}
        >
          {/* 顶部品牌与徽标 */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              {logoSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoSrc} alt="" width={46} height={46} style={{ borderRadius: 11 }} />
              ) : (
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 11,
                    background: "#2a78d6",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 24,
                    fontWeight: 700,
                  }}
                >
                  税
                </div>
              )}
              <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: "#16150f" }}>{SITE_NAME}</div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "8px 20px",
                borderRadius: 999,
                background: "#eaf2fc",
                color: "#1b5db0",
                fontSize: 21,
                fontWeight: 700,
              }}
            >
              {badge}
            </div>
          </div>

          {/* 主标题与副标题 */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 8 }}>
            <div
              style={{
                display: "flex",
                fontSize: titleFontSize,
                fontWeight: 700,
                lineHeight: 1.2,
                color: "#16150f",
                letterSpacing: "-0.02em",
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 25,
                fontWeight: 500,
                lineHeight: 1.4,
                color: "#6b6a64",
              }}
            >
              {subtitle}
            </div>
          </div>

          {/* 核心指标条 */}
          <div style={{ display: "flex", gap: 18, width: "100%", marginTop: 12 }}>
            {metrics.map((m) => (
              <div
                key={m.label}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  padding: "18px 22px",
                  borderRadius: 16,
                  background: "#f6f5f2",
                  border: "1px solid #e5e3dd",
                }}
              >
                <div style={{ display: "flex", fontSize: 18, fontWeight: 500, color: "#6b6a64" }}>{m.label}</div>
                <div style={{ display: "flex", fontSize: 27, fontWeight: 700, color: metricColor(m.accent) }}>{m.value}</div>
              </div>
            ))}
          </div>

          {/* 底栏 */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              paddingTop: 16,
              borderTop: "1px solid #e5e3dd",
              fontSize: 19,
              fontWeight: 500,
              color: "#6b6a64",
            }}
          >
            <div style={{ display: "flex" }}>tax.warmbeing.com</div>
            <div style={{ display: "flex" }}>{footerNote}</div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      ...(fonts.length > 0 ? { fonts } : {}),
    },
  );
}
