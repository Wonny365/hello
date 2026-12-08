import Link from "next/link";
import { Badge, Card, btn } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { displayName, loadClub } from "@/lib/data";
import { formatTime, parseMonth } from "@/lib/labels";
import { addMonths, formatMonth, lastDayOfMonth } from "@/lib/rules";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [{ isAdmin }, club, sp] = await Promise.all([getSession(), loadClub(), searchParams]);
  const month = parseMonth(sp.month, club.engine.currentMonth);
  const isCurrent = month === club.engine.currentMonth;

  const meetings = club.meetings.filter((m) => m.date.startsWith(month));
  const countByMeeting = new Map<string, number>();
  for (const a of club.attendance) countByMeeting.set(a.meeting_id, (countByMeeting.get(a.meeting_id) ?? 0) + 1);

  // C-5 월 요약
  let judged = 0;
  let met = 0;
  const notYet: typeof club.members = [];
  for (const m of club.members) {
    const st = club.engine.monthStatus(club.ruleMember(m), month);
    if (["met", "missed", "open-met", "open-pending"].includes(st)) judged++;
    if (st === "met" || st === "open-met") met++;
    if (st === "open-pending" || st === "missed") notYet.push(m);
  }

  // 달력 칸 (일요일 시작)
  const first = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const days = Number(lastDayOfMonth(month).slice(8));
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link href={`/calendar?month=${addMonths(month, -1)}`} className={btn.ghost} aria-label="이전 달">
          ◀
        </Link>
        <div className="text-center">
          <h1 className="text-xl font-bold">{formatMonth(month)}</h1>
          {!isCurrent && (
            <Link href="/calendar" className="text-xs text-indigo-600 underline">
              이번 달로
            </Link>
          )}
        </div>
        <Link href={`/calendar?month=${addMonths(month, 1)}`} className={btn.ghost} aria-label="다음 달">
          ▶
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        <Card className="!p-3">
          <div className="text-xs text-slate-500">정모</div>
          <div className="text-lg font-bold">{meetings.length}회</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xs text-slate-500">의무 충족</div>
          <div className="text-lg font-bold">
            {met}
            <span className="text-sm font-normal text-slate-400"> / {judged}명</span>
          </div>
        </Card>
        <Link href={`/calendar/table?month=${month}`} className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-indigo-700 shadow-sm hover:bg-indigo-100">
          <div className="text-xs">월별</div>
          <div className="font-bold">출석 현황표 →</div>
        </Link>
      </div>

      <Card className="!p-2">
        <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-500">
          {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
            <div key={d} className={`py-1 ${i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : ""}`}>
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg bg-slate-200">
          {cells.map((day, i) => {
            if (!day) return <div key={i} className="min-h-16 bg-slate-50" />;
            const date = `${month}-${String(day).padStart(2, "0")}`;
            const dayMeetings = meetings.filter((m) => m.date === date);
            const isToday = date === club.today;
            return (
              <div key={i} className="relative min-h-16 bg-white p-1">
                <div className={`text-xs ${isToday ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 font-bold text-white" : i % 7 === 0 ? "text-red-500" : "text-slate-600"}`}>
                  {day}
                </div>
                <div className="mt-0.5 space-y-0.5">
                  {dayMeetings.map((m) => (
                    <Link
                      key={m.id}
                      href={`/meetings/${m.id}`}
                      title={m.title}
                      className="relative z-[1] block truncate rounded bg-indigo-600 px-1 py-0.5 text-[10px] font-medium leading-tight text-white hover:bg-indigo-700"
                    >
                      <span className="hidden sm:inline">{m.title} · </span>
                      {countByMeeting.get(m.id) ?? 0}명
                    </Link>
                  ))}
                </div>
                {isAdmin && dayMeetings.length === 0 && (
                  <Link href={`/meetings/new?date=${date}`} className="absolute inset-0" aria-label={`${date} 정모 등록`} />
                )}
              </div>
            );
          })}
        </div>
        {isAdmin && <p className="px-1 pt-2 text-xs text-slate-400">빈 날짜를 누르면 정모를 등록할 수 있어요.</p>}
      </Card>

      {meetings.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold">이번 달 정모</h2>
          <ul className="divide-y divide-slate-100">
            {meetings.map((m) => (
              <li key={m.id}>
                <Link href={`/meetings/${m.id}`} className="flex items-center justify-between py-2 text-sm hover:text-indigo-700">
                  <span>
                    {Number(m.date.slice(8))}일 {formatTime(m.start_time)} {m.title}
                    {m.location && <span className="text-slate-400"> · {m.location}</span>}
                  </span>
                  <Badge tone="indigo">{countByMeeting.get(m.id) ?? 0}명 참석</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(isCurrent || notYet.length > 0) && meetings.length > 0 && (
        <Card>
          <h2 className="mb-1 font-semibold">{isCurrent ? "이번 달 아직 미참석" : "이 달 불참자"}</h2>
          <p className="mb-2 text-xs text-slate-500">휴면 회원과 이번 달 가입한 회원은 빠져 있어요.</p>
          {notYet.length === 0 ? (
            <p className="text-sm text-emerald-700">모두 참석했어요 🎉</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {notYet.map((m) => (
                <Link key={m.id} href={`/members/${m.id}`}>
                  <Badge tone={isCurrent ? "amber" : "red"}>{displayName(m)}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}

      {isAdmin && (
        <Link href={`/meetings/new?date=${isCurrent ? club.today : `${month}-01`}`} className={`${btn.primary} w-full`}>
          + 정모 등록
        </Link>
      )}
    </div>
  );
}
