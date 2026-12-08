import { notFound } from "next/navigation";
import { MemberForm } from "@/components/MemberForm";
import { BackLink, Card, PageTitle } from "@/components/ui";
import { updateMember } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { loadClub } from "@/lib/data";

export default async function EditMember({ params }: { params: Promise<{ id: string }> }) {
  const [{ isAdmin, sb }, club, { id }] = await Promise.all([getSession(), loadClub(), params]);
  const member = club.members.find((m) => m.id === id);
  if (!isAdmin || !member) notFound();
  const { data: priv } = await sb.from("member_private").select("phone,memo").eq("member_id", id).maybeSingle();
  return (
    <div>
      <BackLink href={`/members/${id}`}>← {member.name}</BackLink>
      <PageTitle>회원 수정</PageTitle>
      <Card>
        <MemberForm action={updateMember.bind(null, id)} defaults={{ ...member, ...priv }} submitLabel="저장" />
      </Card>
    </div>
  );
}
