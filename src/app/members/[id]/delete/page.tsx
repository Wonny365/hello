import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmNameInput } from "@/components/ConfirmNameInput";
import { BackLink, Card, PageTitle, btn, input } from "@/components/ui";
import { deleteMember } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { loadClub } from "@/lib/data";

/** M-3 회원 삭제(탈퇴): 영향 안내 → 이름 입력 확인 */
export default async function DeleteMember({ params }: { params: Promise<{ id: string }> }) {
  const [{ isAdmin }, club, { id }] = await Promise.all([getSession(), loadClub(), params]);
  const member = club.members.find((m) => m.id === id);
  if (!isAdmin || !member) notFound();
  const attendance = club.attendance.filter((a) => a.member_id === id).length;
  const warnings = club.judgements.get(id)!.warnings.length;
  const dormancies = club.dormancies.filter((d) => d.member_id === id).length;

  return (
    <div>
      <BackLink href={`/members/${id}`}>← {member.name}</BackLink>
      <PageTitle>회원 삭제 (탈퇴)</PageTitle>
      <Card className="space-y-4 border-red-200">
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          <p className="font-semibold">삭제하면 되돌릴 수 없습니다.</p>
          <p className="mt-1">아래 기록이 모두 영구 삭제되고, 주의 명단·출석 현황·정모 참석자 명단 어디에도 남지 않습니다.</p>
          <ul className="mt-2 list-inside list-disc">
            <li>회원 정보 (연락처·메모 포함)</li>
            <li>출석 기록 {attendance}건 (지난 정모의 참석 인원 수도 줄어듭니다)</li>
            <li>주의 기록 {warnings}건 (유효·소멸·취소 모두)</li>
            <li>휴면 기록 {dormancies}건, 강퇴 관련 기록</li>
          </ul>
        </div>
        <ActionForm action={deleteMember.bind(null, id)}>
          <ConfirmNameInput name={member.name} inputClass={input} buttonClass={btn.danger} />
        </ActionForm>
      </Card>
    </div>
  );
}
