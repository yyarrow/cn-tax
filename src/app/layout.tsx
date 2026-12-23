import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { TAX_YEAR } from "@/lib/taxYear";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${TAX_YEAR} 个税计算器：全年到手、汇算退税与年终奖 · ${SITE_NAME}`,
    template: `%s · ${SITE_NAME}`,
  },
  description: `免费的 ${TAX_YEAR} 年个人所得税计算器：填工作经历和月薪，自动反推五险一金，逐月看预扣税率跳档，算出汇算清缴退税或补税，对比年终奖单独计税 vs 并入，期权 / RSU 兑现拐点一图看清。数据只存本地，不上传。`,
  keywords: [
    "个税计算器",
    `${TAX_YEAR} 个税计算器`,
    "个人所得税计算器",
    "税后工资计算器",
    "年终奖计算器",
    "年终奖个税",
    "汇算清缴退税",
    "个税退税计算",
    "五险一金计算",
    "累计预扣法",
    "专项附加扣除",
    "期权行权个税",
    "RSU 个税",
  ],
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "zh_CN",
    siteName: SITE_NAME,
    title: `${TAX_YEAR} 个税计算器 · ${SITE_NAME}`,
    description: "填工作经历和月薪，算清全年个税、汇算退补、年终奖和期权怎么拿最省。免费，数据不上传。",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TAX_YEAR} 个税计算器 · ${SITE_NAME}`,
    description: "填工作经历和月薪，算清全年个税、汇算退补、年终奖和期权怎么拿最省。",
    images: ["/og.png"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  icons: { icon: "/icon.svg", apple: "/logo.png" },
  other: {
    ...(process.env.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION ? { "baidu-site-verification": process.env.NEXT_PUBLIC_BAIDU_SITE_VERIFICATION } : {}),
    // 百度移动适配：同一 URL 自适应
    "applicable-device": "pc,mobile",
    "format-detection": "telephone=no",
  },
};

export const viewport: Viewport = {
  themeColor: "#f6f5f2",
  width: "device-width",
  initialScale: 1,
};

const RESTORE_SCRIPT =
  'try{if(/[#&][sbwpo]=/.test(location.hash)||/[?&]city=/.test(location.search)||["cn-tax-profile-v1","cn-tax-bonus-v1","cn-tax-salary-v1","cn-tax-offers-v1","cn-tax-pension-v1"].some(function(k){return localStorage.getItem(k)}))document.documentElement.dataset.restore="1"}catch(e){}';

export default function RootLayout({ children }: { children: ReactNode }) {
  const tongji = process.env.NEXT_PUBLIC_BAIDU_TONGJI_ID;
  return (
    <html
      lang="zh-CN"
      suppressHydrationWarning
      className="h-full antialiased"
      style={{ ["--font-sans-stack" as string]: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif' }}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: RESTORE_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {children}
        <Analytics />
        {tongji && <Script id="baidu-tongji" src={`https://hm.baidu.com/hm.js?${tongji}`} strategy="afterInteractive" />}
      </body>
    </html>
  );
}
