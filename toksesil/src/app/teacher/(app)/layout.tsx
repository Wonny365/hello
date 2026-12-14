import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { NavLink } from "@/components/NavLink";
import { requireTeacher } from "@/lib/session";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const { email, myClass, sb } = await requireTeacher();
  let openReports = 0;
  if (myClass?.exchange_id) {
    const { count } = await sb.from("reports").select("id", { count: "exact", head: true }).is("resolved_at", null);
    openReports = count ?? 0;
  }
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-8 px-8 py-2.5">
          <Link href="/teacher" className="flex items-baseline gap-2">
            <span className="font-display text-2xl text-pencil">톡서실</span>
            <span className="text-sm font-semibold text-ink-soft">선생님</span>
          </Link>
          <nav className="flex gap-1" aria-label="교사 메뉴">
            <NavLink href="/teacher" exact>준비하기</NavLink>
            <NavLink href="/teacher/students">학생·인물</NavLink>
            <NavLink href="/teacher/pairs">짝 배정</NavLink>
            <NavLink href="/teacher/monitor">
              대화 현황
              {openReports > 0 && (
                <span className="ml-1.5 rounded-full bg-alert px-1.5 py-px text-xs font-bold text-white" aria-label={`알림 ${openReports}개`}>{openReports}</span>
              )}
            </NavLink>
            <NavLink href="/teacher/settings">톡 시간 설정</NavLink>
          </nav>
          <form action={signOut} className="ml-auto flex items-center gap-3 text-sm text-ink-soft">
            <span>{email}</span>
            <button className="rounded-lg px-3 py-1.5 hover:bg-paper hover:text-ink">로그아웃</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-8 py-8">{children}</main>
    </div>
  );
}
