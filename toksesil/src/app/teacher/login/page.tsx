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
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="font-display text-2xl text-pencil">톡서실</Link>
        <h1 className="mt-6 font-display text-4xl">선생님 로그인</h1>
        <div className="mt-8 rounded-3xl border border-line bg-white p-7">
          <ActionForm action={teacherLogin}>
            <Field label="이메일">
              <input name="email" type="email" required autoComplete="email" autoFocus className={input} />
            </Field>
            <Field label="비밀번호">
              <input name="password" type="password" required autoComplete="current-password" className={input} />
            </Field>
            <SubmitButton className={`${btn.primary} w-full py-3`}>로그인</SubmitButton>
          </ActionForm>
        </div>
        <p className="mt-4 text-sm text-ink-soft">계정이 없다면 관리 담당 선생님께 Supabase에서 교사 계정을 만들어 달라고 해 주세요.</p>
      </div>
    </main>
  );
}
