import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Card, Field, PageTitle, btn, input } from "@/components/ui";
import { addAdmin, removeAdmin, setViewerCode } from "@/app/actions";
import { getSession } from "@/lib/auth";

export default async function SettingsPage() {
  const { isAdmin, sb, email } = await getSession();
  if (!isAdmin) notFound();
  const [{ data: admins }, { data: settings }, { data: logs }] = await Promise.all([
    sb.from("admins").select("email,added_by,created_at").order("created_at"),
    sb.from("settings").select("viewer_code_hash").eq("id", 1).single(),
    sb.from("audit_logs").select("id,actor,summary,created_at").order("id", { ascending: false }).limit(30),
  ]);
  const h = await headers();
  const siteUrl = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  return (
    <div className="space-y-4">
      <PageTitle>설정</PageTitle>

      <Card className="space-y-3">
        <h2 className="font-semibold">회원 공유 링크</h2>
        <p className="text-sm text-slate-600">이 주소를 단톡방에 공유하면 회원들이 로그인 없이 읽기 전용으로 볼 수 있어요.</p>
        <code className="block break-all rounded-lg bg-slate-100 px-3 py-2 text-sm">{siteUrl}</code>
        <ActionForm action={setViewerCode} className="space-y-2">
          <Field
            label={`입장 코드 ${settings?.viewer_code_hash ? "(현재 켜짐)" : "(현재 꺼짐)"}`}
            hint="코드를 정하면 링크를 받은 사람도 코드를 입력해야 볼 수 있어요. 코드를 바꾸면 기존 입장자도 새 코드를 입력해야 합니다(링크 재발급 효과). 비워 두고 저장하면 꺼집니다."
          >
            <input name="code" placeholder="새 입장 코드 (4자 이상)" autoComplete="off" className={input} />
          </Field>
          <SubmitButton className={btn.secondary}>저장</SubmitButton>
        </ActionForm>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">관리자</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {(admins ?? []).map((a) => (
            <li key={a.email} className="flex items-center justify-between py-2">
              <span>
                {a.email} {a.email === email && <span className="text-xs text-indigo-600">(나)</span>}
              </span>
              {(admins ?? []).length > 1 && (
                <ActionForm action={removeAdmin.bind(null, a.email)} className="" confirm={`${a.email} 님을 관리자에서 해제할까요?`}>
                  <SubmitButton className={`${btn.ghost} !text-red-600`}>해제</SubmitButton>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        <ActionForm action={addAdmin} className="flex gap-2">
          <input name="email" type="email" required placeholder="추가할 관리자 이메일" className={input} />
          <SubmitButton className={btn.primary}>추가</SubmitButton>
        </ActionForm>
        <p className="text-xs text-slate-500">추가된 사람은 &quot;관리자 로그인&quot;에서 이 이메일로 로그인하면 됩니다.</p>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-semibold">월 마감</h2>
        <p className="text-sm text-slate-600">
          월 마감은 자동이에요. 매월 1일(한국 시간)이 되면 지난달 불참자에게 주의가 붙고, 기한이 지난 주의는 말일 다음 날 자동으로 사라집니다.
          지난 출석을 고치면 판정도 바로 다시 계산돼요.
        </p>
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">최근 변경 이력</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {(logs ?? []).map((l) => (
            <li key={l.id} className="py-1.5">
              <span className="text-xs text-slate-400">
                {new Date(l.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} · {l.actor}
              </span>
              <div>{l.summary}</div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
