import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { MeetingForm } from "@/components/MeetingForm";
import { BackLink, Card, PageTitle, btn } from "@/components/ui";
import { deleteMeeting, updateMeeting } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { loadClub } from "@/lib/data";

export default async function EditMeeting({ params }: { params: Promise<{ id: string }> }) {
  const [{ isAdmin }, club, { id }] = await Promise.all([getSession(), loadClub(), params]);
  const meeting = club.meetings.find((m) => m.id === id);
  if (!isAdmin || !meeting) notFound();
  const attendees = club.attendance.filter((a) => a.meeting_id === id).length;
  const closed = meeting.date.slice(0, 7) < club.engine.currentMonth;
  return (
    <div className="space-y-4">
      <BackLink href={`/meetings/${id}`}>← 정모</BackLink>
      <PageTitle>정모 수정</PageTitle>
      <Card>
        <MeetingForm action={updateMeeting.bind(null, id)} defaults={meeting} submitLabel="저장" />
      </Card>
      <Card className="border-red-200">
        <h2 className="font-semibold text-red-700">정모 삭제</h2>
        <p className="mt-1 text-sm text-slate-600">
          이 정모의 출석 기록 {attendees}건도 함께 삭제됩니다.
          {closed && " 이미 마감된 달이라 그 달의 주의 판정이 다시 계산됩니다."}
        </p>
        <ActionForm
          action={deleteMeeting.bind(null, id)}
          className="mt-3"
          confirm={`정모를 삭제할까요? 출석 기록 ${attendees}건도 함께 사라집니다.`}
        >
          <SubmitButton className={btn.danger}>정모 삭제</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
