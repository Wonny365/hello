import { notFound } from "next/navigation";
import { MemberForm } from "@/components/MemberForm";
import { BackLink, Card, PageTitle } from "@/components/ui";
import { createMember } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { todayKST } from "@/lib/rules";

export default async function NewMember() {
  const { isAdmin } = await getSession();
  if (!isAdmin) notFound();
  return (
    <div>
      <BackLink href="/members">← 회원</BackLink>
      <PageTitle>회원 등록</PageTitle>
      <Card>
        <MemberForm action={createMember} defaults={{ joined_at: todayKST() }} submitLabel="등록" />
      </Card>
    </div>
  );
}
