import "@fontsource-variable/noto-sans-kr";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/noto-serif-kr/700.css";
import "./style.css";
export const metadata = {
  title: "OUR AWARDS · 우리들의 시상식",
  description: "함께 투표하고, 우리만의 시상식을 열어보세요.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
