import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { BackLink, Badge, Card, Empty, Field, btn, input } from "@/components/ui";
import { createDormancy, endDormancy } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { displayName, loadClub } from "@/lib/data";
import { formatDate, statusLabel } from "@/lib/labels";
import { addMonths, formatMonth, monthIndex, DORMANCY_MAX_PER_YEAR, DORMANCY_MAX_SPAN } from "@/lib/rules";

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ isAdmin, sb }, club, { id }] = await Promise.all([getSession(), loadClub(), params]);
  const member = club.members.find((m) => m.id === id);
  if (!member) notFound();
  const j = club.judgements.get(id)!;
  const rm = club.ruleMember(member);
  const current = club.engine.currentMonth;

  let priv: { phone: string | null; memo: string | null } | null = null;
  let reasons = new Map<string, string>();
  if (isAdmin) {
    const [{ data: p }, { data: r }] = await Promise.all([
      sb.from("member_private").select("phone,memo").eq("member_id", id).maybeSingle(),
      sb
        .from("dormancy_reasons")
        .select("dormancy_id,reason")
        .in(
          "dormancy_id",
          club.dormancies.filter((d) => d.member_id === id).map((d) => d.id),
        ),
    ]);
    priv = p;
    reasons = new Map((r ?? []).map((x) => [x.dormancy_id, x.reason]));
  }

  // A-5 최근 12개월 그리드
  const months = Array.from({ length: 12 }, (_, i) => addMonths(current, i - 11));
  const dormancies = club.dormancies
    .filter((d) => d.member_id === id)
    .sort((a, b) => a.start_month.localeCompare(b.start_month));
  const attendedDates = club.meetings.filter((mt) => club.engine.hasAttended(mt.id, id)).map((mt) => mt);

  return (
    <div className="space-y-4">
      <BackLink href="/members">← 회원</BackLink>

      <Card>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">{displayName(member)}</h1>
            <p className="mt-1 text-sm text-slate-500">가입일 {member.joined_at}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {member.status === "expelled" && <Badge tone="red">강퇴 ({member.expelled_at})</Badge>}
              {j.pendingExpulsion && <Badge tone="red">강퇴 대상</Badge>}
              {j.dormantNow && member.status === "active" && <Badge>💤 휴면 중 · {formatMonth(addMonths(j.dormantNow.endMonth, 1))} 복귀</Badge>}
              {j.activeWarningCount > 0 ? <Badge tone="amber">유효 주의 {j.activeWarningCount}</Badge> : <Badge tone="green">주의 없음</Badge>}
            </div>
          </div>
          {isAdmin && (
            <Link href={`/members/${id}/edit`} className={btn.secondary}>
              수정
            </Link>
          )}
        </div>
        {isAdmin && (priv?.phone || priv?.memo) && (
          <div className="mt-3 space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
            <p className="text-xs text-slate-400">🔒 관리자만 보이는 정보</p>
            {priv?.phone && <p>📞 {priv.phone}</p>}
            {priv?.memo && <p className="whitespace-pre-wrap">📝 {priv.memo}</p>}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">최근 12개월 출석</h2>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
          {months.map((m) => {
            const st = club.engine.monthStatus(rm, m);
            return (
              <div key={m} className="rounded-lg bg-slate-50 p-1.5 text-center" title={statusLabel[st].text}>
                <div className="text-[10px] text-slate-400">
                  {m.slice(2, 4)}.{m.slice(5)}
                </div>
                <div className="h-5 text-sm">{statusLabel[st].icon}</div>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-500">✅ 충족 · ❌ 불참 · 💤 휴면 · ➖ 가입월 · ⏳ 이번 달 미참석 · · 정모 없음</p>
        {attendedDates.length > 0 && (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-slate-600">참석한 정모 {attendedDates.length}회</summary>
            <ul className="mt-2 space-y-1">
              {attendedDates
                .slice()
                .reverse()
                .map((mt) => (
                  <li key={mt.id}>
                    <Link href={`/meetings/${mt.id}`} className="text-slate-600 hover:text-indigo-700">
                      {mt.date.slice(0, 4)}년 {formatDate(mt.date)} {mt.title}
                    </Link>
                  </li>
                ))}
            </ul>
          </details>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">주의 이력</h2>
        {j.warnings.length === 0 ? (
          <Empty>주의 기록이 없어요.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {j.warnings
              .slice()
              .reverse()
              .map((w) => (
                <li key={w.absenceMonth} className="flex items-center justify-between py-2">
                  <span>
                    {formatMonth(w.absenceMonth)} 불참
                    <span className="text-slate-400"> · {w.expiresOn} 소멸</span>
                  </span>
                  {w.status === "active" && <Badge tone="amber">유효 D-{w.daysLeft}</Badge>}
                  {w.status === "expired" && <Badge>소멸</Badge>}
                  {w.status === "cancelled" && <Badge>취소됨</Badge>}
                </li>
              ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">휴면</h2>
        {dormancies.length === 0 ? (
          <Empty>휴면 기록이 없어요.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {dormancies.map((d) => {
              const ended = monthIndex(d.end_month) < monthIndex(current);
              const scheduled = monthIndex(d.start_month) > monthIndex(current);
              return (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <div>
                      {formatMonth(d.start_month)} ~ {formatMonth(d.end_month)}{" "}
                      {ended ? <Badge>종료</Badge> : scheduled ? <Badge tone="indigo">예정</Badge> : <Badge tone="green">진행 중</Badge>}
                    </div>
                    {isAdmin && reasons.get(d.id) && <div className="text-xs text-slate-500">🔒 {reasons.get(d.id)}</div>}
                  </div>
                  {isAdmin && !ended && (
                    <ActionForm
                      action={endDormancy.bind(null, d.id)}
                      className=""
                      confirm={
                        monthIndex(d.start_month) >= monthIndex(current)
                          ? "이 휴면을 취소할까요?"
                          : "휴면을 조기 종료할까요? 이번 달부터 바로 참석 의무가 생깁니다."
                      }
                    >
                      <SubmitButton className={btn.ghost}>
                        {monthIndex(d.start_month) >= monthIndex(current) ? "취소" : "조기 종료"}
                      </SubmitButton>
                    </ActionForm>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {isAdmin && member.status === "active" && (
          <details className="mt-3 rounded-lg bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-medium text-indigo-700">+ 휴면 지정</summary>
            <ActionForm action={createDormancy.bind(null, id)} className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="시작월">
                  <input type="month" name="start_month" required min={current} defaultValue={current} className={input} />
                </Field>
                <Field label="종료월">
                  <input type="month" name="end_month" required min={current} defaultValue={current} className={input} />
                </Field>
              </div>
              <Field label="사유 *" hint="🔒 관리자만 볼 수 있어요.">
                <input name="reason" required placeholder="예: 해외 출장" className={input} />
              </Field>
              <p className="text-xs text-slate-500">
                한 번에 최대 {DORMANCY_MAX_SPAN}개월, 최근 12개월 동안 합계 {DORMANCY_MAX_PER_YEAR}개월까지. 지난달로는 지정할 수 없고,
                휴면 중에도 기존 주의의 소멸일은 그대로예요. 종료월이 끝나면 자동으로 활성이 됩니다.
              </p>
              <SubmitButton className={btn.primary}>휴면 지정</SubmitButton>
            </ActionForm>
          </details>
        )}
      </Card>

      {isAdmin && (
        <Link href={`/members/${id}/delete`} className={`${btn.secondary} w-full !text-red-600`}>
          회원 삭제 (탈퇴)
        </Link>
      )}
    </div>
  );
}
