import { IssueStudents } from "@/components/IssueStudents";
import { StudentRow } from "@/components/StudentRow";
import { Card, Empty, PageTitle } from "@/components/ui";
import { requireTeacher } from "@/lib/session";

export default async function StudentsPage() {
  const { sb, myClass } = await requireTeacher();
  if (!myClass) return <Empty>먼저 학급 관리에서 내 학급을 만들어 주세요.</Empty>;
  const [{ data: classes }, { data: students }] = await Promise.all([
    sb.from("classes").select("id, name, book_title").order("created_at"),
    sb.from("students").select("id, class_id, nickname, character_name, character_intro").order("nickname"),
  ]);
  const mine = (students ?? []).filter((s) => s.class_id === myClass.id);
  const partner = classes?.find((c) => c.id !== myClass.id);
  const theirs = (students ?? []).filter((s) => s.class_id === partner?.id);

  return (
    <div className="space-y-6">
      <PageTitle>학생·인물</PageTitle>
      <div className="grid grid-cols-[1fr_24rem] gap-6">
        <Card>
          <h2 className="mb-1 font-bold">{myClass.name} <span className="text-sm font-normal text-slate-500">{mine.length}명 · 책 {myClass.book_title || "미정"}</span></h2>
          <p className="mb-3 text-xs text-slate-500">인물 이름과 한 줄 소개는 짝에게 보여요. 같은 인물을 여러 학생이 맡아도 괜찮아요.</p>
          {mine.length === 0 ? <Empty>오른쪽에서 학생 계정을 만들어 주세요.</Empty> : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="w-28 pb-1">닉네임</th><th className="pb-1" colSpan={2}>맡을 인물 · 한 줄 소개</th><th></th></tr>
              </thead>
              <tbody>{mine.map((s) => <StudentRow key={s.id} s={s} editable />)}</tbody>
            </table>
          )}
        </Card>
        <Card className="h-fit">
          <h2 className="mb-1 font-bold">학생 계정 발급</h2>
          <p className="mb-3 text-xs text-slate-500">실명은 저장하지 않아요. 임시 비밀번호(숫자 6자리)는 만든 직후 한 번만 보여 주니 바로 인쇄하세요. 잊어버리면 &lsquo;비밀번호 재발급&rsquo;을 누르면 돼요.</p>
          <IssueStudents classCode={myClass.code} />
        </Card>
      </div>
      {partner && (
        <Card>
          <h2 className="mb-3 font-bold">짝 학급: {partner.name} <span className="text-sm font-normal text-slate-500">{theirs.length}명 · 책 {partner.book_title || "미정"} (보기만 가능)</span></h2>
          <table className="w-full text-sm">
            <tbody>{theirs.map((s) => <StudentRow key={s.id} s={s} editable={false} />)}</tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
