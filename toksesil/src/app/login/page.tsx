import Link from "next/link";
import { redirect } from "next/navigation";
import { studentLogin } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { btn, input } from "@/components/ui";
import { getViewer } from "@/lib/session";

function Step({ n, label, hint, children }: { n: number; label: string; hint: string; children: React.ReactNode }) {
  return (
    <label className="grid grid-cols-[2.5rem_1fr] items-start gap-x-4">
      <span className="mt-1 flex h-10 w-10 items-center justify-center rounded-full bg-pencil font-display text-xl text-white">{n}</span>
      <span className="space-y-1.5">
        <span className="block text-base font-bold">{label}</span>
        {children}
        <span className="block text-xs text-ink-soft">{hint}</span>
      </span>
    </label>
  );
}

export default async function StudentLogin() {
  const v = await getViewer();
  if (v.role === "student") redirect("/talk");
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="font-display text-2xl text-pencil">톡서실</Link>
        <h1 className="mt-6 font-display text-4xl">입장 쪽지를 보고 차례대로 써요</h1>
        <div className="mt-8 rounded-3xl border border-line bg-white p-7">
          <ActionForm action={studentLogin} className="space-y-6">
            <Step n={1} label="학급코드" hint="영어와 숫자 6글자">
              <input name="code" required autoComplete="off" autoCapitalize="characters" maxLength={6} autoFocus
                className={`${input} text-center text-2xl font-bold uppercase tracking-[0.35em]`} placeholder="ABC123" />
            </Step>
            <Step n={2} label="닉네임" hint="쪽지에 적힌 그대로">
              <input name="nickname" required autoComplete="username" className={`${input} text-lg`} />
            </Step>
            <Step n={3} label="비밀번호" hint="숫자 6자리">
              <input name="password" type="password" required inputMode="numeric" autoComplete="current-password" className={`${input} text-lg tracking-[0.3em]`} />
            </Step>
            <SubmitButton className={`${btn.marker} w-full py-3.5 text-lg`}>톡서실 들어가기</SubmitButton>
          </ActionForm>
        </div>
        <p className="mt-4 text-center text-sm text-ink-soft">쪽지를 잃어버렸다면 선생님께 새 비밀번호를 받아요.</p>
      </div>
    </main>
  );
}
