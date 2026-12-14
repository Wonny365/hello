import Link from "next/link";
import { redirect } from "next/navigation";
import { studentLogin } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field, input } from "@/components/ui";
import { getViewer } from "@/lib/session";

export default async function StudentLogin() {
  const v = await getViewer();
  if (v.role === "student") redirect("/talk");
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-lg">
        <h1 className="text-center text-2xl font-black text-indigo-700">톡서실 입장</h1>
        <p className="mb-6 mt-1 text-center text-sm text-slate-500">선생님께 받은 쪽지를 보고 입력하세요.</p>
        <ActionForm action={studentLogin}>
          <Field label="① 학급코드">
            <input name="code" required autoComplete="off" autoCapitalize="characters" maxLength={6}
              className={`${input} text-center text-xl font-bold uppercase tracking-[0.3em]`} placeholder="ABC123" />
          </Field>
          <Field label="② 닉네임">
            <input name="nickname" required autoComplete="username" className={`${input} text-lg`} />
          </Field>
          <Field label="③ 비밀번호">
            <input name="password" type="password" required inputMode="numeric" autoComplete="current-password" className={`${input} text-lg tracking-widest`} />
          </Field>
          <SubmitButton className="w-full rounded-xl bg-[#fee500] py-3 text-lg font-bold text-slate-900 hover:brightness-95 disabled:opacity-50">
            들어가기
          </SubmitButton>
        </ActionForm>
        <Link href="/" className="mt-4 block text-center text-xs text-slate-400 underline">처음으로</Link>
      </div>
    </main>
  );
}
