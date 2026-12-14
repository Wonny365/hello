import { createClass, linkClass, unlinkClass, updateClass } from "@/app/actions/teacher";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Badge, Card, Field, PageTitle, btn, input } from "@/components/ui";
import { requireTeacher } from "@/lib/session";

export default async function TeacherHome() {
  const { sb, myClass } = await requireTeacher();

  if (!myClass) {
    return (
      <div className="mx-auto max-w-lg">
        <PageTitle>내 학급 만들기</PageTitle>
        <Card>
          <ActionForm action={createClass}>
            <Field label="학급 이름" hint="선생님들에게만 보여요. 학생에게는 상대 학교가 드러나지 않아요.">
              <input name="name" required placeholder="예: ○○초 6학년 2반" className={input} />
            </Field>
            <Field label="우리 반이 읽을 책">
              <input name="book_title" placeholder="책 제목" className={input} />
            </Field>
            <SubmitButton className={btn.primary}>학급 만들기</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    );
  }

  const [{ data: classes }, { count: myStudents }] = await Promise.all([
    sb.from("classes").select("id, name, book_title, teacher_email, code").order("created_at"),
    sb.from("students").select("id", { count: "exact", head: true }).eq("class_id", myClass.id),
  ]);
  const partner = classes?.find((c) => c.id !== myClass.id);

  return (
    <div className="space-y-6">
      <PageTitle>학급 관리</PageTitle>
      <div className="grid grid-cols-2 gap-6">
        <Card>
          <div className="mb-4 flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">내 학급</p>
              <p className="text-lg font-bold">{myClass.name}</p>
              <p className="text-sm text-slate-500">학생 {myStudents ?? 0}명</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">학급코드 (학생 입장·짝 학급 연결에 사용)</p>
              <p className="font-mono text-3xl font-black tracking-widest text-indigo-700">{myClass.code}</p>
            </div>
          </div>
          <ActionForm action={updateClass} className="space-y-3">
            <Field label="학급 이름">
              <input name="name" defaultValue={myClass.name} required className={input} />
            </Field>
            <Field label="우리 반이 읽을 책">
              <input name="book_title" defaultValue={myClass.book_title ?? ""} className={input} />
            </Field>
            <SubmitButton className={btn.secondary}>저장</SubmitButton>
          </ActionForm>
        </Card>

        <Card>
          <p className="mb-3 text-xs font-semibold text-slate-500">짝 학급</p>
          {partner ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <p className="text-lg font-bold">{partner.name}</p>
                <Badge tone="green">연결됨</Badge>
              </div>
              <dl className="grid grid-cols-[6rem_1fr] gap-y-1 text-sm">
                <dt className="text-slate-500">담임</dt><dd>{partner.teacher_email}</dd>
                <dt className="text-slate-500">읽을 책</dt><dd>{partner.book_title || "-"}</dd>
                <dt className="text-slate-500">학급코드</dt><dd className="font-mono">{partner.code}</dd>
              </dl>
              <ActionForm action={unlinkClass} confirm="짝 학급 연결을 해제할까요? (짝 배정이 없을 때만 가능)">
                <button className="text-xs text-slate-400 underline hover:text-red-600">연결 해제</button>
              </ActionForm>
            </div>
          ) : (
            <ActionForm action={linkClass}>
              <p className="text-sm text-slate-600">짝 학급 선생님께 학급코드를 받아 입력하세요. 한 분만 입력하면 두 학급이 함께 연결돼요.</p>
              <Field label="짝 학급의 학급코드">
                <input name="code" required maxLength={6} className={`${input} font-mono text-lg uppercase tracking-widest`} />
              </Field>
              <SubmitButton className={btn.primary}>연결하기</SubmitButton>
            </ActionForm>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 font-bold">준비 순서</h2>
        <ol className="grid grid-cols-5 gap-3 text-sm">
          {[
            ["1. 학급 만들기", "학급코드가 생겨요"],
            ["2. 짝 학급 연결", "상대 학급코드 입력"],
            ["3. 학생 계정 발급", "닉네임·임시 비밀번호 쪽지 인쇄"],
            ["4. 인물·짝 배정", "모둠별 인물 정하고 짝 짓기"],
            ["5. 톡 시작", "사용 시간·기간 확인"],
          ].map(([t, d]) => (
            <li key={t} className="rounded-xl bg-slate-50 p-3">
              <p className="font-semibold">{t}</p>
              <p className="text-xs text-slate-500">{d}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
