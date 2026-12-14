import Link from "next/link";
import { resolveReport } from "@/app/actions/teacher";
import { ActionForm } from "@/components/ActionForm";
import { Badge, Card, Empty, PageTitle, SectionTitle, btn } from "@/components/ui";
import { loadExchange } from "@/lib/exchange";
import { FILTER_MESSAGES, type FilterCategory } from "@/lib/filter";
import { pairStatus, type PairStatus } from "@/lib/rules";
import { requireTeacher } from "@/lib/session";

const STATUS: Record<PairStatus, { label: string; tone: "red" | "amber" | "slate" | "green"; order: number }> = {
  stalled: { label: "멈춤", tone: "red", order: 0 },
  waiting: { label: "답 기다림", tone: "amber", order: 1 },
  new: { label: "시작 전", tone: "slate", order: 2 },
  ok: { label: "진행 중", tone: "green", order: 3 },
};
const CATEGORY_LABEL: Record<FilterCategory, string> = {
  profanity: "욕설", phone: "전화번호", sns: "SNS", address: "주소", identity: "실명·학교", custom: "금지어",
};
const when = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });

export default async function MonitorPage() {
  const { sb, myClass } = await requireTeacher();
  if (!myClass?.exchange_id) return <Empty action={<Link href="/teacher" className={btn.primary}>준비하기로 가기</Link>}>짝 학급과 먼저 연결해요.</Empty>;
  const [{ mine, partner, studentMap, rooms }, { data: reports }, { data: filters }] = await Promise.all([
    loadExchange(sb, myClass.id),
    sb.from("reports").select("id, note, created_at, reporter_id, message_id, messages(room_id, body, sender_id)").is("resolved_at", null).order("created_at"),
    sb.rpc("filter_stats"),
  ]);
  const now = new Date();
  const name = (id: string) => {
    const s = studentMap.get(id);
    return s ? `${s.character_name || "인물 미정"}(${s.nickname})` : "?";
  };
  const filterBy = new Map<string, { category: FilterCategory; n: number }[]>();
  for (const f of (filters ?? []) as { student_id: string; category: FilterCategory; n: number }[]) {
    filterBy.set(f.student_id, [...(filterBy.get(f.student_id) ?? []), f]);
  }

  const rows = rooms
    .map((r) => ({ ...r, status: pairStatus(r.stat?.last_at ?? null, now) }))
    .sort((x, y) => STATUS[x.status].order - STATUS[y.status].order || (x.stat?.last_at ?? "").localeCompare(y.stat?.last_at ?? ""));
  const counts = rows.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {} as Record<PairStatus, number>);
  const total = rows.reduce((n, r) => n + (r.stat?.total ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageTitle hint="멈춘 짝이 맨 위에 와요. 이름이 파란 굵은 글씨인 학생이 답할 차례예요." action={<a href="/teacher/export" className={btn.secondary}>대화 CSV 내려받기</a>}>대화 현황</PageTitle>

      {reports && reports.length > 0 && (
        <Card className="border-alert/40">
          <SectionTitle aside="확인한 뒤 ‘확인함’을 누르면 목록에서 빠져요.">학생이 알린 톡 {reports.length}개</SectionTitle>
          <ul className="space-y-2">
            {reports.map((r) => {
              const m = r.messages as unknown as { room_id: string; body: string; sender_id: string } | null;
              return (
                <li key={r.id} className="flex items-start gap-3 rounded-xl bg-alert-tint/50 p-3 text-sm">
                  <div className="flex-1">
                    <p><b>{name(r.reporter_id)}</b> 학생이 알림 · {when.format(new Date(r.created_at))}{r.note && <> · &ldquo;{r.note}&rdquo;</>}</p>
                    <p className="mt-1.5 rounded-lg bg-white px-3 py-1.5">{m ? <><b>{name(m.sender_id)}</b>: {m.body}</> : "(지워진 톡)"}</p>
                  </div>
                  {m && <Link href={`/teacher/monitor/${m.room_id}`} className={btn.secondary}>대화 보기</Link>}
                  <ActionForm action={resolveReport.bind(null, r.id)} className="">
                    <button className={btn.ghost}>확인함</button>
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-2 text-sm text-ink-soft">짝 {rows.length}쌍이 톡 {total}개를 주고받았어요.</span>
        {(["stalled", "waiting", "new", "ok"] as PairStatus[]).map((k) => (
          <Badge key={k} tone={STATUS[k].tone}>{STATUS[k].label} {counts[k] ?? 0}</Badge>
        ))}
      </div>

      <Card>
        <p className="mb-3 text-xs text-ink-soft">멈춤: 평일 2일 넘게 톡이 없어요. 답 기다림: 평일 1일 넘게 답이 없어요. 이 현황은 학생에게 보이지 않아요.</p>
        {rows.length === 0 ? <Empty action={<Link href="/teacher/pairs" className={btn.primary}>짝 짓기</Link>}>아직 짝이 없어요.</Empty> : (
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-soft">
              <tr>
                <th className="py-2.5">상태</th>
                <th>{mine?.name ?? "내 학급"}</th>
                <th>{partner?.name ?? "짝 학급"}</th>
                <th className="text-right">톡 수 (왼/오)</th>
                <th className="pl-4">마지막 톡</th>
                <th>필터에 걸림</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const st = STATUS[r.status];
                const waitingFor = r.stat?.last_sender ? (r.stat.last_sender === r.a ? r.b : r.a) : null;
                const filt = [...(filterBy.get(r.a) ?? []), ...(filterBy.get(r.b) ?? [])];
                return (
                  <tr key={r.id} className={`border-b border-line ${r.status === "stalled" ? "bg-alert-tint/50" : ""}`}>
                    <td className="py-3"><Badge tone={st.tone}>{st.label}</Badge></td>
                    <td className={waitingFor === r.a && r.status !== "ok" ? "font-bold text-pencil" : ""}>{name(r.a)}</td>
                    <td className={waitingFor === r.b && r.status !== "ok" ? "font-bold text-pencil" : ""}>{name(r.b)}</td>
                    <td className="text-right tabular-nums">{r.stat?.total ?? 0} <span className="text-xs text-ink-faint">({r.stat?.per_sender[r.a] ?? 0}/{r.stat?.per_sender[r.b] ?? 0})</span></td>
                    <td className="pl-4 text-ink-soft">{r.stat ? when.format(new Date(r.stat.last_at)) : "-"}</td>
                    <td className="text-xs text-ink-soft" title={filt.map((f) => FILTER_MESSAGES[f.category]).join("\n")}>
                      {filt.map((f) => `${CATEGORY_LABEL[f.category] ?? f.category} ${f.n}`).join(", ") || "-"}
                    </td>
                    <td className="text-right"><Link href={`/teacher/monitor/${r.id}`} className="font-semibold text-pencil hover:underline">대화 보기</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        
      </Card>
    </div>
  );
}
