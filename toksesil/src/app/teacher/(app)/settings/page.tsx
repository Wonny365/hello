import { changeTeacherPassword } from "@/app/actions/auth";
import { updateSettings } from "@/app/actions/teacher";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Badge, Card, Empty, Field, PageTitle, btn, input } from "@/components/ui";
import { hhmm, sendBlockReason, type ExchangeSettings } from "@/lib/rules";
import { requireTeacher } from "@/lib/session";

export default async function SettingsPage() {
  const { sb, myClass } = await requireTeacher();
  const password = (
    <Card className="max-w-md">
      <h2 className="mb-3 font-bold">내 비밀번호 바꾸기</h2>
      <ActionForm action={changeTeacherPassword} className="flex gap-2">
        <input name="password" type="password" minLength={8} required placeholder="새 비밀번호 (8자 이상)" autoComplete="new-password" className={input} />
        <SubmitButton className={btn.secondary}>바꾸기</SubmitButton>
      </ActionForm>
    </Card>
  );
  if (!myClass?.exchange_id) return <div className="space-y-6"><Empty>학급 관리에서 짝 학급과 먼저 연결해 주세요.</Empty>{password}</div>;
  const { data: e } = await sb.from("exchanges").select("*").eq("id", myClass.exchange_id).single();
  const reason = sendBlockReason(e as ExchangeSettings);

  return (
    <div className="space-y-6">
      <PageTitle>단계·시간 설정</PageTitle>
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <h2 className="font-bold">톡 사용 시간</h2>
          {reason ? <Badge tone="slate">지금은 읽기만 가능: {reason}</Badge> : <Badge tone="green">지금 톡을 보낼 수 있어요</Badge>}
        </div>
        <p className="mb-4 text-sm text-slate-500">두 학급이 함께 쓰는 설정이에요. 어느 선생님이 바꾸든 두 반에 바로 적용돼요. 이 시간 밖의 전송은 데이터베이스에서 막혀요.</p>
        <ActionForm action={updateSettings} className="grid grid-cols-2 gap-x-8 gap-y-4">
          <div className="flex items-end gap-2">
            <Field label="보낼 수 있는 시간 (시작)"><input name="send_start" type="time" defaultValue={hhmm(e.send_start)} required className={input} /></Field>
            <span className="pb-2">~</span>
            <Field label="끝"><input name="send_end" type="time" defaultValue={hhmm(e.send_end)} required className={input} /></Field>
          </div>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="weekdays_only" defaultChecked={e.weekdays_only} /> 주말에는 읽기만 가능</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="paused" defaultChecked={e.paused} /> <span className="font-semibold text-red-600">톡 일시정지</span> (공휴일·현장체험학습 등)</label>
          </div>
          <div className="flex items-end gap-2">
            <Field label="톡 기간 시작" hint="비우면 제한 없음"><input name="talk_start" type="date" defaultValue={e.talk_start ?? ""} className={input} /></Field>
            <span className="pb-7">~</span>
            <Field label="톡 기간 종료" hint="비우면 제한 없음"><input name="talk_end" type="date" defaultValue={e.talk_end ?? ""} className={input} /></Field>
          </div>
          <Field label="추가 금지어" hint="쉼표나 줄바꿈으로 구분. 욕설·전화번호·SNS·주소·실명 패턴은 기본으로 막혀요. 학생 실명은 넣지 않는 것을 권해요.">
            <textarea name="banned_words" rows={3} defaultValue={(e.banned_words ?? []).join(", ")} className={input} />
          </Field>
          <div className="col-span-2"><SubmitButton className={btn.primary}>저장</SubmitButton></div>
        </ActionForm>
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">마무리 단계 열기 <Badge tone="indigo">확장 기능 · 준비 중</Badge></h2>
        <ul className="space-y-1 text-sm text-slate-500">
          <li>☐ 대화 리포트 열기 (4-1 대화 돌아보기, 6월)</li>
          <li>☐ 공동 이야기 쓰기 열기 (4-3 두 인물이 만난다면, 7월)</li>
        </ul>
      </Card>
      {password}
    </div>
  );
}
