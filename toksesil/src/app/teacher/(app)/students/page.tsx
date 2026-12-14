import { IssueStudents } from "@/components/IssueStudents";
import { StudentRow } from "@/components/StudentRow";
import Link from "next/link";
import { Card, Empty, PageTitle, SectionTitle, btn } from "@/components/ui";
import { requireTeacher } from "@/lib/session";

export default async function StudentsPage() {
  const { sb, myClass } = await requireTeacher();
  if (!myClass) return <Empty action={<Link href="/teacher" className={btn.primary}>학급 만들기</Link>}>먼저 내 학급을 만들어요.</Empty>;
  const [{ data: classes }, { data: students }] = await Promise.all([
    sb.from("classes").select("id, name, book_title").order("created_at"),
    sb.from("students").select("id, class_id, nickname, character_name, character_intro").order("nickname"),
  ]);
  const mine = (students ?? []).filter((s) => s.class_id === myClass.id);
  const partner = classes?.find((c) => c.id !== myClass.id);
  const theirs = (students ?? []).filter((s) => s.class_id === partner?.id);

  return (
    <div className="space-y-6">
      <PageTitle hint="오른쪽에서 계정을 만들고, 왼쪽 표에서 학생마다 맡을 인물을 적어요.">학생·인물</PageTitle>
      <div className="grid grid-cols-[1fr_24rem] gap-6">
        <Card>
          <SectionTitle aside={`${mine.length}명, 책 ${myClass.book_title || "미정"}`}>{myClass.name}</SectionTitle>
          <p className="-mt-1 mb-4 text-sm text-ink-soft">인물 이름과 한 줄 소개는 짝에게 보여요. 같은 인물을 여러 학생이 맡아도 괜찮아요.</p>
          {mine.length === 0 ? <Empty>오른쪽에서 학생 계정을 만들면 여기에 명단이 생겨요.</Empty> : (
            <table className="w-full text-sm">
              <thead className="border-b border-line text-left text-xs text-ink-soft">
                <tr><th className="w-28 pb-1">닉네임</th><th className="pb-1" colSpan={2}>맡을 인물 · 한 줄 소개</th><th></th></tr>
              </thead>
              <tbody>{mine.map((s) => <StudentRow key={s.id} s={s} editable />)}</tbody>
            </table>
          )}
        </Card>
        <Card className="h-fit">
          <SectionTitle>학생 계정 만들기</SectionTitle>
          <p className="-mt-1 mb-4 text-sm leading-relaxed text-ink-soft">닉네임을 한 줄에 하나씩 적으면 숫자 6자리 비밀번호가 자동으로 만들어져요. 비밀번호는 만든 직후에만 보이니 바로 쪽지를 인쇄하세요. 실명은 적지 마세요.</p>
          <IssueStudents classCode={myClass.code} />
        </Card>
      </div>
      {partner && (
        <Card>
          <SectionTitle aside={`${theirs.length}명, 책 ${partner.book_title || "미정"}, 보기만 할 수 있어요`}>짝 학급: {partner.name}</SectionTitle>
          <table className="w-full text-sm">
            <tbody>{theirs.map((s) => <StudentRow key={s.id} s={s} editable={false} />)}</tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
