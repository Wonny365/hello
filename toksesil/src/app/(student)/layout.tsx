import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { NavLink } from "@/components/NavLink";
import { characterLabel, requireStudent } from "@/lib/session";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { student } = await requireStudent();
  return (
    <div className="flex h-screen flex-col">
      <header className="flex shrink-0 items-center gap-8 border-b border-line bg-white px-6 py-2.5">
        <Link href="/talk" className="font-display text-2xl text-pencil">톡서실</Link>
        <nav className="flex gap-1" aria-label="학생 메뉴">
          <NavLink href="/talk">톡방</NavLink>
          <NavLink href="/card">내 인물 카드</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="flex items-center gap-2 rounded-full bg-marker-tint py-1 pl-1 pr-3 text-sm">
            <span className="rounded-full bg-marker px-2.5 py-0.5 font-display text-base">{characterLabel(student)}</span>
            <span className="text-ink-soft">{student.nickname}</span>
          </span>
          <form action={signOut}>
            <button className="rounded-lg px-3 py-1.5 text-sm text-ink-soft hover:bg-paper hover:text-ink">나가기</button>
          </form>
        </div>
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
