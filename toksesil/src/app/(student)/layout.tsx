import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { NavLink } from "@/components/NavLink";
import { characterLabel, requireStudent } from "@/lib/session";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { student } = await requireStudent();
  return (
    <div className="flex h-screen flex-col">
      <header className="flex shrink-0 items-center gap-6 border-b border-slate-200 bg-white px-6 py-2.5">
        <Link href="/talk" className="text-lg font-black text-indigo-700">📚💬 톡서실</Link>
        <nav className="flex gap-1">
          <NavLink href="/talk">톡방</NavLink>
          <NavLink href="/card">내 인물 카드</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-slate-500">
            나는 <b className="text-slate-800">{characterLabel(student)}</b>
            <span className="text-slate-400"> ({student.nickname})</span>
          </span>
          <form action={signOut}>
            <button className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100">나가기</button>
          </form>
        </div>
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
