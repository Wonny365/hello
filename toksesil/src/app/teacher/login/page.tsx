import Link from "next/link";
import { redirect } from "next/navigation";
import { teacherLogin } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field, btn, input } from "@/components/ui";
import { getViewer } from "@/lib/session";

export default async function TeacherLogin() {
  const v = await getViewer();
  if (v.role === "teacher") redirect("/teacher");
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="mb-6 text-xl font-bold">선생님 로그인</h1>
        <ActionForm action={teacherLogin}>
          <Field label="이메일">
            <input name="email" type="email" required autoComplete="email" className={input} />
          </Field>
          <Field label="비밀번호">
            <input name="password" type="password" required autoComplete="current-password" className={input} />
          </Field>
          <SubmitButton className={`${btn.primary} w-full`}>로그인</SubmitButton>
        </ActionForm>
        <p className="mt-4 text-xs text-slate-500">교사 계정은 관리 담당 선생님이 Supabase에서 만들어 드려요.</p>
        <Link href="/" className="mt-2 block text-xs text-slate-400 underline">처음으로</Link>
      </div>
    </main>
  );
}
