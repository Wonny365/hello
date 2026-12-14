import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR, Jua } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

// 제목·인물 이름: 둥글고 친근한 Jua / 본문: 또렷한 IBM Plex Sans KR (한글 글꼴은 미리 불러오지 않는다)
const jua = Jua({ weight: "400", subsets: ["latin"], variable: "--font-jua", preload: false, display: "swap" });
const plex = IBM_Plex_Sans_KR({ weight: ["400", "500", "600", "700"], subsets: ["latin"], variable: "--font-plex", preload: false, display: "swap" });

export const metadata: Metadata = {
  title: "톡서실",
  description: "인물 교환톡으로 시작하는 교환독서",
};

export const viewport: Viewport = {
  themeColor: "#3657d6",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // 모든 화면을 요청마다 렌더링한다 (로그인 상태·DB에 따라 달라짐)
  return (
    <html lang="ko" className={`${jua.variable} ${plex.variable}`}>
      <body className="bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
