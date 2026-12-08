import Link from "next/link";
import { notFound } from "next/navigation";
import { AttendanceList, type AttendanceRow } from "@/components/AttendanceList";
import { BackLink, Badge, Card, Empty, btn } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { displayName, loadClub } from "@/lib/data";
import { formatDate, formatTime } from "@/lib/labels";
import { monthOf } from "@/lib/rules";

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ isAdmin }, club, { id }] = await Promise.all([getSession(), loadClub(), params]);
  const meeting = club.meetings.find((m) => m.id === id);
  if (!meeting) notFound();
  const month = monthOf(meeting.date);
  const othersThisMonth = club.meetings.filter((m) => m.id !== id && m.date.startsWith(month));

  // 그 날 회원이었던 사람(가입일 이후, 강퇴 전) + 이미 출석 기록이 있는 사람
  const rows: AttendanceRow[] = club.members
    .filter((m) => {
      const attended = club.engine.hasAttended(id, m.id);
      const memberThen = m.joined_at <= meeting.date && (m.status === "active" || (m.expelled_at ?? "") > meeting.date);
      return attended || memberThen;
    })
    .map((m) => ({
      id: m.id,
      name: m.name,
      nickname: m.nickname,
      attended: club.engine.hasAttended(id, m.id),
      dormant: !!club.engine.dormancyAt(m.id, month),
      needsThisMonth: !othersThisMonth.some((o) => club.engine.hasAttended(o.id, m.id)),
    }));
  const attendees = rows.filter((r) => r.attended);
  const absentees = rows.filter((r) => !r.attended);

  return (
    <div className="space-y-4">
      <BackLink href={`/calendar?month=${month}`}>← 달력</BackLink>
      <Card>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">{meeting.title}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {formatDate(meeting.date)} {formatTime(meeting.start_time)}
              {meeting.location && ` · ${meeting.location}`}
            </p>
            {meeting.memo && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{meeting.memo}</p>}
          </div>
          {isAdmin && (
            <Link href={`/meetings/${id}/edit`} className={btn.secondary}>
              수정
            </Link>
          )}
        </div>
      </Card>

      {isAdmin ? (
        <Card>
          <h2 className="mb-2 font-semibold">출석 체크</h2>
          {rows.length === 0 ? <Empty>이 날짜에 회원이 없습니다.</Empty> : <AttendanceList meetingId={id} rows={rows} />}
        </Card>
      ) : (
        <>
          <Card>
            <h2 className="mb-2 font-semibold">참석 {attendees.length}명</h2>
            {attendees.length === 0 ? (
              <Empty>아직 출석 체크 전이에요.</Empty>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {attendees.map((r) => (
                  <Link key={r.id} href={`/members/${r.id}`}>
                    <Badge tone="indigo">{displayName(r)}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold">불참 {absentees.length}명</h2>
            <div className="flex flex-wrap gap-1.5">
              {absentees.map((r) => (
                <Link key={r.id} href={`/members/${r.id}`}>
                  <Badge>
                    {displayName(r)}
                    {r.dormant && " 💤"}
                  </Badge>
                </Link>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
