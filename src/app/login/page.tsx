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
            <Field label="관리자 이메일" hint="메일로 로그인 코드와 링크를 보내드려요.">
              <input name="email" type="email" required autoComplete="email" className={input} />
            </Field>
            <SubmitButton className={`${btn.primary} w-full`}>로그인 메일 받기</SubmitButton>
          </ActionForm>
        ) : (
          <ActionForm action={verifyLoginCode}>
            <p className="text-sm text-slate-600">
              <b>{email}</b>로 메일을 보냈어요. 메일의 링크를 누르거나, 메일에 적힌 코드를 입력하세요.
            </p>
            <input type="hidden" name="email" value={email} />
            <Field label="로그인 코드">
              <input name="token" inputMode="numeric" autoComplete="one-time-code" required className={`${input} tracking-widest`} />
            </Field>
            <SubmitButton className={`${btn.primary} w-full`}>로그인</SubmitButton>
            <a href="/login" className="block text-center text-xs text-slate-500 underline">
              다른 이메일로 다시 받기
            </a>
          </ActionForm>
        )}
      </Card>
    </div>
  );
}
