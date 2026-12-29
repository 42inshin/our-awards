import "@fontsource-variable/noto-sans-kr";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/noto-serif-kr/700.css";
import "./style.css";
import type { Metadata } from "next";
const site =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : "http://localhost:3000");
const title = "OUR AWARDS · 우리들의 시상식",
  description =
    "친구, 동료, 가족과 함께 후보를 정하고 투표해 보세요. 레드카펫 위 스포트라이트처럼, 우리만의 시상식을 열어드립니다.";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title,
  description,
  applicationName: "OUR AWARDS",
  keywords: ["시상식", "우리들의 시상식", "투표", "어워즈", "OUR AWARDS"],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "OUR AWARDS",
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
