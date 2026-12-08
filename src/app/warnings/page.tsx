import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Badge, Card, Empty, PageTitle, btn, input } from "@/components/ui";
import { cancelWarning, confirmExpulsion, holdExpulsion } from "@/app/actions";
import { getSession } from "@/lib/auth";
import { displayName, loadClub } from "@/lib/data";
import { formatMonth, type WarningInfo } from "@/lib/rules";

function WarningLine({ w, memberId, isAdmin }: { w: WarningInfo; memberId: string; isAdmin: boolean }) {
  return (
    <li className="py-1.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span>
          {formatMonth(w.absenceMonth)} 불참 → <span className="font-medium">{w.expiresOn} 소멸</span>
        </span>
        <Badge tone={w.daysLeft <= 7 ? "green" : "amber"}>{w.daysLeft <= 7 ? `곧 소멸 D-${w.daysLeft}` : `D-${w.daysLeft}`}</Badge>
      </div>
      {isAdmin && (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs text-slate-400">주의 취소</summary>
          <ActionForm action={cancelWarning.bind(null, memberId, w.absenceMonth)} className="mt-2 flex gap-2">
            <input name="reason" required placeholder="취소 사유 (예: 출석 오입력)" className={input} />
            <SubmitButton className={btn.secondary}>취소</SubmitButton>
          </ActionForm>
        </details>
      )}
    </li>
  );
}

export default async function WarningsPage({ searchParams }: { searchParams: Promise<{ history?: string }> }) {
  const [{ isAdmin }, club, sp] = await Promise.all([getSession(), loadClub(), searchParams]);
  const showHistory = sp.history === "1";
  const active = club.members.filter((m) => m.status === "active");
  const byId = new Map(club.members.map((m) => [m.id, m]));

  const pending = active.filter((m) => club.judgements.get(m.id)!.pendingExpulsion);
  // W-5 정렬: 주의 수 많은 순 → 소멸 예정일 늦은 순
  const warned = active
    .filter((m) => !club.judgements.get(m.id)!.pendingExpulsion && club.judgements.get(m.id)!.activeWarningCount > 0)
    .sort((a, b) => {
      const ja = club.judgements.get(a.id)!;
      const jb = club.judgements.get(b.id)!;
      const last = (j: typeof ja) => j.warnings.filter((w) => w.status === "active").at(-1)?.expiresOn ?? "";
      return jb.activeWarningCount - ja.activeWarningCount || last(jb).localeCompare(last(ja));
    });

  return (
    <div className="space-y-4">
      <PageTitle>주의 회원</PageTitle>
      <p className="-mt-2 text-xs text-slate-500">
        정모에 한 달 동안 한 번도 오지 않으면 주의 1회. 주의는 불참한 달로부터 6개월 뒤 말일에 사라지고, 그 사이에 또 불참하면 강퇴 대상이 됩니다.
      </p>

      {pending.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-red-700">🚨 강퇴 대상 {pending.length}명</h2>
          {pending.map((m) => {
            const j = club.judgements.get(m.id)!;
            const counted = j.warnings.filter((w) => w.status !== "cancelled");
            return (
              <Card key={m.id} className="border-red-300 bg-red-50/50">
                <div className="flex items-center justify-between">
                  <Link href={`/members/${m.id}`} className="font-bold hover:underline">
                    {displayName(m)}
                  </Link>
                  <Badge tone="red">강퇴 대상</Badge>
                </div>
                <p className="mt-1 text-sm text-red-800">{formatMonth(j.pendingExpulsion!)} 불참으로 주의 2회 누적</p>
                <ul className="mt-1 text-sm text-slate-600">
                  {counted.slice(-3).map((w) => (
                    <li key={w.absenceMonth}>
                      · {formatMonth(w.absenceMonth)} 불참 ({w.status === "active" ? `${w.expiresOn} 소멸 예정` : "소멸"})
                    </li>
                  ))}
                </ul>
                {isAdmin && (
                  <div className="mt-3 space-y-2">
                    <ActionForm
                      action={confirmExpulsion.bind(null, m.id, j.pendingExpulsion!)}
                      className=""
                      confirm={`${m.name} 님의 강퇴를 확정할까요?`}
                    >
                      <SubmitButton className={`${btn.danger} w-full`}>강퇴 확정</SubmitButton>
                    </ActionForm>
                    <details>
                      <summary className="cursor-pointer text-sm text-slate-600">보류</summary>
                      <ActionForm action={holdExpulsion.bind(null, m.id, j.pendingExpulsion!)} className="mt-2 flex gap-2">
                        <input name="reason" required placeholder="보류 사유 (필수)" className={input} />
                        <SubmitButton className={btn.secondary}>보류</SubmitButton>
                      </ActionForm>
                    </details>
                  </div>
                )}
              </Card>
            );
          })}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-semibold">⚠️ 주의 {warned.length}명</h2>
        {warned.length === 0 ? (
          <Card>
            <Empty>유효한 주의를 받은 회원이 없어요.</Empty>
          </Card>
        ) : (
          warned.map((m) => {
            const j = club.judgements.get(m.id)!;
            return (
              <Card key={m.id}>
                <div className="flex items-center justify-between">
                  <Link href={`/members/${m.id}`} className="font-semibold hover:underline">
                    {displayName(m)}
                  </Link>
                  <Badge tone="amber">주의 {j.activeWarningCount}</Badge>
                </div>
                <ul className="mt-1 divide-y divide-slate-100">
                  {j.warnings
                    .filter((w) => w.status === "active")
                    .map((w) => (
                      <WarningLine key={w.absenceMonth} w={w} memberId={m.id} isAdmin={isAdmin} />
                    ))}
                </ul>
              </Card>
            );
          })
        )}
      </section>

      <Link href={showHistory ? "/warnings" : "/warnings?history=1"} className="block text-center text-sm text-indigo-600 underline">
        {showHistory ? "이력 숨기기" : "지난 이력 보기 (소멸·취소·강퇴·보류)"}
      </Link>

      {showHistory && (
        <Card>
          <h2 className="mb-2 font-semibold">이력</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {club.decisions
              .slice()
              .sort((a, b) => b.decided_at.localeCompare(a.decided_at))
              .map((d) => (
                <li key={`${d.member_id}-${d.trigger_month}`} className="py-2">
                  {d.decision === "confirmed" ? <Badge tone="red">강퇴 확정</Badge> : <Badge>강퇴 보류</Badge>}{" "}
                  {byId.get(d.member_id)?.name} · {formatMonth(d.trigger_month)} 누적 · {d.decided_at.slice(0, 10)}
                  {d.reason && isAdmin && <div className="text-xs text-slate-500">사유: {d.reason}</div>}
                </li>
              ))}
            {club.members.flatMap((m) =>
              club.judgements
                .get(m.id)!
                .warnings.filter((w) => w.status !== "active")
                .map((w) => (
                  <li key={`${m.id}-${w.absenceMonth}`} className="py-2">
                    <Badge>{w.status === "expired" ? "소멸" : "취소"}</Badge> {m.name} · {formatMonth(w.absenceMonth)} 불참 주의
                    {w.status === "expired" && ` · ${w.expiresOn} 소멸`}
                    {w.status === "cancelled" && isAdmin && (
                      <div className="text-xs text-slate-500">
                        사유: {club.cancellations.find((c) => c.member_id === m.id && c.absence_month === w.absenceMonth)?.reason}
                      </div>
                    )}
                  </li>
                )),
            )}
          </ul>
          <p className="mt-2 text-xs text-slate-400">삭제(탈퇴)한 회원의 기록은 남지 않습니다.</p>
        </Card>
      )}
    </div>
  );
}
