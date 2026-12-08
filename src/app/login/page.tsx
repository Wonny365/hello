import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Card, Field, PageTitle, btn, input } from "@/components/ui";
import { sendLoginCode, verifyLoginCode } from "@/app/actions";
import { getSession } from "@/lib/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const [{ isAdmin }, sp] = await Promise.all([getSession(), searchParams]);
  if (isAdmin) redirect("/calendar");
  const email = sp.email ?? "";
  return (
    <div className="mx-auto max-w-sm">
      <PageTitle>관리자 로그인</PageTitle>
      <Card>
        {!email ? (
          <ActionForm action={sendLoginCode}>
            <Field label="관리자 이메일" hint="이 이메일로 로그인 링크를 보내드려요.">
              <input name="email" type="email" required autoComplete="email" className={input} />
            </Field>
            <SubmitButton className={`${btn.primary} w-full`}>로그인 메일 받기</SubmitButton>
          </ActionForm>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              <b>{email}</b>로 메일을 보냈어요.
            </p>
            <ol className="list-inside list-decimal space-y-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <li>메일함에서 &quot;Your sign-in link&quot; 메일을 여세요. (스팸함도 확인)</li>
              <li>
                메일 속 <b>Sign in</b> 링크를 누르면 바로 로그인돼요.
              </li>
              <li>휴대폰 메일 앱에서 눌러도 괜찮아요. 링크는 한 번만 쓸 수 있어요.</li>
            </ol>
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">메일에 6자리 코드가 있나요?</summary>
              <ActionForm action={verifyLoginCode} className="mt-3 space-y-3">
                <input type="hidden" name="email" value={email} />
                <Field label="로그인 코드">
                  <input name="token" inputMode="numeric" autoComplete="one-time-code" required className={`${input} tracking-widest`} />
                </Field>
                <SubmitButton className={`${btn.primary} w-full`}>코드로 로그인</SubmitButton>
              </ActionForm>
            </details>
            <a href="/login" className="block text-center text-xs text-slate-500 underline">
              메일이 안 왔다면 다시 받기
            </a>
          </div>
        )}
      </Card>
    </div>
  );
}
