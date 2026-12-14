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
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-6 py-2.5">
          <Link href="/teacher" className="text-lg font-black text-indigo-700">📚💬 톡서실 <span className="text-sm font-semibold text-slate-400">교사</span></Link>
          <nav className="flex gap-1">
            <NavLink href="/teacher" exact>학급 관리</NavLink>
            <NavLink href="/teacher/students">학생·인물</NavLink>
            <NavLink href="/teacher/pairs">짝 배정</NavLink>
            <NavLink href="/teacher/monitor">
              대화 현황
              {openReports > 0 && <span className="ml-1 rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">{openReports}</span>}
            </NavLink>
            <NavLink href="/teacher/settings">단계·시간 설정</NavLink>
          </nav>
          <form action={signOut} className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            <span>{email}</span>
            <button className="rounded-md px-2 py-1 hover:bg-slate-100">로그아웃</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
    </div>
  );
}
