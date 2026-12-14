import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/session";

export default async function Home() {
  const v = await getViewer();
  if (v.role === "student") redirect("/talk");
  if (v.role === "teacher") redirect("/teacher");
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4">
      <div className="text-center">
        <p className="text-6xl">📚💬</p>
        <h1 className="mt-4 text-4xl font-black text-indigo-700">톡서실</h1>
        <p className="mt-2 text-slate-600">인물 교환톡으로 시작하는 교환독서</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/login" className="rounded-2xl bg-[#fee500] px-10 py-5 text-center text-lg font-bold text-slate-900 shadow hover:brightness-95">
          학생 입장
        </Link>
        <Link href="/teacher/login" className="rounded-2xl border border-slate-300 bg-white px-10 py-5 text-center text-lg font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
          선생님 로그인
        </Link>
      </div>
    </main>
  );
}
