import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BottomNav } from "@/components/BottomNav";
import { HashLoginCatcher } from "@/components/HashLoginCatcher";
import { getSession } from "@/lib/auth";
import { loadClub } from "@/lib/data";
import { supabaseEnv } from "@/lib/supabase/server";
import { signOut } from "./actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "초보초보 출석부",
  description: "정모 출석과 주의 현황을 관리하는 앱",
  appleWebApp: { capable: true, title: "초보초보" },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // 모든 화면을 요청마다 렌더링한다 (환경 변수 없이 빌드해도 정적 페이지로 굳지 않게)
  if (!supabaseEnv()) {
    return (
      <html lang="ko">
        <body className="bg-slate-50 text-slate-900 antialiased">
          <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        </body>
      </html>
    );
  }
  const { email, isAdmin } = await getSession();
  let pendingCount = 0;
  try {
    const club = await loadClub();
    pendingCount = [...club.judgements.values()].filter((j) => j.pendingExpulsion).length;
  } catch {
    // 아직 DB 스키마가 없으면 각 화면에서 오류를 보여준다
  }

  return (
    <html lang="ko">
      <body className="bg-slate-50 text-slate-900 antialiased">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <Link href="/calendar" className="font-bold text-indigo-700">
              🎲 초보초보 출석부
            </Link>
            {isAdmin ? (
              <form action={signOut} className="flex items-center gap-2 text-xs text-slate-500">
                <span className="hidden sm:inline">{email}</span>
                <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-700">관리자</span>
                <button className="underline hover:text-slate-800">로그아웃</button>
              </form>
            ) : (
              <Link href="/login" className="text-xs text-slate-500 underline hover:text-slate-800">
                관리자 로그인
              </Link>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 pb-28 pt-4">{children}</main>
        <BottomNav isAdmin={isAdmin} pendingCount={pendingCount} />
        <HashLoginCatcher />
      </body>
    </html>
  );
}
