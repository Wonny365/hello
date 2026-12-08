import Link from "next/link";
import { BackLink, Empty, btn } from "@/components/ui";
import { loadClub } from "@/lib/data";
import { parseMonth, statusLabel } from "@/lib/labels";
import { addMonths, formatMonth } from "@/lib/rules";

/** A-3 월별 출석 현황표 */
export default async function TablePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [club, sp] = await Promise.all([loadClub(), searchParams]);
  const month = parseMonth(sp.month, club.engine.currentMonth);
  const meetings = club.meetings.filter((m) => m.date.startsWith(month));
  const rows = club.members
    .map((m) => ({ m, st: club.engine.monthStatus(club.ruleMember(m), month) }))
    .filter((r) => r.st !== "not-member");

  return (
    <div>
      <BackLink href={`/calendar?month=${month}`}>← 달력</BackLink>
      <div className="mb-3 flex items-center justify-between">
        <Link href={`/calendar/table?month=${addMonths(month, -1)}`} className={btn.ghost}>
          ◀
        </Link>
        <h1 className="text-lg font-bold">{formatMonth(month)} 출석 현황표</h1>
        <Link href={`/calendar/table?month=${addMonths(month, 1)}`} className={btn.ghost}>
          ▶
        </Link>
      </div>
      {rows.length === 0 ? (
        <Empty>표시할 회원이 없습니다.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="sticky left-0 bg-slate-50 px-3 py-2 text-left">회원</th>
                {meetings.map((mt) => (
                  <th key={mt.id} className="px-2 py-2 text-center whitespace-nowrap">
                    <Link href={`/meetings/${mt.id}`} className="hover:text-indigo-700">
                      {Number(mt.date.slice(8))}일
                    </Link>
                  </th>
                ))}
                <th className="px-3 py-2 text-center">판정</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ m, st }) => (
                <tr key={m.id}>
                  <td className="sticky left-0 bg-white px-3 py-2 whitespace-nowrap">
                    <Link href={`/members/${m.id}`} className="hover:text-indigo-700">
                      {m.name}
                    </Link>
                  </td>
                  {meetings.map((mt) => (
                    <td key={mt.id} className="px-2 py-2 text-center">
                      {club.engine.hasAttended(mt.id, m.id) ? "●" : <span className="text-slate-300">·</span>}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-center whitespace-nowrap" title={statusLabel[st].text}>
                    {statusLabel[st].icon} <span className="text-xs text-slate-500">{statusLabel[st].text}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">
        ✅ 충족 · ❌ 불참(주의) · 💤 휴면 · ➖ 가입월 · ⏳ 이번 달 아직 미참석 · 번개는 출석으로 인정하지 않아요.
      </p>
    </div>
  );
}
