import Link from "next/link";
import { Badge, Card, Empty, PageTitle, btn, input } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { loadClub } from "@/lib/data";
import { statusLabel } from "@/lib/labels";

const FILTERS = [
  { key: "current", label: "전체(활성+휴면)" },
  { key: "active", label: "활성" },
  { key: "dormant", label: "휴면" },
  { key: "expelled", label: "강퇴" },
] as const;

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  const [{ isAdmin }, club, sp] = await Promise.all([getSession(), loadClub(), searchParams]);
  const q = (sp.q ?? "").trim();
  const f = FILTERS.some((x) => x.key === sp.f) ? sp.f! : "current";

  const list = club.members.filter((m) => {
    const j = club.judgements.get(m.id)!;
    const dormant = !!j.dormantNow && m.status === "active";
    if (f === "current" && m.status === "expelled") return false;
    if (f === "active" && (m.status !== "active" || dormant)) return false;
    if (f === "dormant" && !dormant) return false;
    if (f === "expelled" && m.status !== "expelled") return false;
    return !q || m.name.includes(q) || (m.nickname ?? "").includes(q);
  });

  return (
    <div className="space-y-3">
      <PageTitle
        action={
          isAdmin && (
            <Link href="/members/new" className={btn.primary}>
              + 회원 등록
            </Link>
          )
        }
      >
        회원 <span className="text-base font-normal text-slate-400">{list.length}명</span>
      </PageTitle>

      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="이름 또는 닉네임 검색" className={input} />
        <input type="hidden" name="f" value={f} />
        <button className={btn.secondary}>검색</button>
      </form>
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((x) => (
          <Link
            key={x.key}
            href={`/members?f=${x.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full px-3 py-1 text-xs ${f === x.key ? "bg-slate-800 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
          >
            {x.label}
          </Link>
        ))}
      </div>

      <Card className="!p-0">
        {list.length === 0 ? (
          <Empty>{club.members.length === 0 ? "아직 등록된 회원이 없어요." : "조건에 맞는 회원이 없어요."}</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((m) => {
              const j = club.judgements.get(m.id)!;
              const st = club.engine.monthStatus(club.ruleMember(m), club.engine.currentMonth);
              return (
                <li key={m.id}>
                  <Link href={`/members/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                    <span className="w-6 text-center" title={`이번 달: ${statusLabel[st].text}`}>
                      {statusLabel[st].icon}
                    </span>
                    <span className="flex-1">
                      <span className="font-medium">{m.name}</span>
                      {m.nickname && <span className="text-sm text-slate-400"> ({m.nickname})</span>}
                    </span>
                    {m.status === "expelled" && <Badge tone="red">강퇴</Badge>}
                    {j.pendingExpulsion && <Badge tone="red">강퇴 대상</Badge>}
                    {j.dormantNow && m.status === "active" && <Badge>💤 휴면 ~{j.dormantNow.endMonth}</Badge>}
                    {j.activeWarningCount > 0 && <Badge tone="amber">주의 {j.activeWarningCount}</Badge>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="text-xs text-slate-500">왼쪽 아이콘은 이번 달 상태예요. ✅ 참석 · ⏳ 아직 미참석 · 💤 휴면 · ➖ 가입월</p>
    </div>
  );
}
