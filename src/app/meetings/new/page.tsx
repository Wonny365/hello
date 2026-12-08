import { notFound } from "next/navigation";
import { MeetingForm } from "@/components/MeetingForm";
import { BackLink, Card, PageTitle } from "@/components/ui";
import { createMeeting } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { todayKST } from "@/lib/rules";

export default async function NewMeeting({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const [{ isAdmin }, sp] = await Promise.all([getSession(), searchParams]);
  if (!isAdmin) notFound();
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayKST();
  return (
    <div>
      <BackLink href={`/calendar?month=${date.slice(0, 7)}`}>← 달력</BackLink>
      <PageTitle>정모 등록</PageTitle>
      <Card>
        <MeetingForm action={createMeeting} defaults={{ date }} submitLabel="등록" />
      </Card>
    </div>
  );
}
