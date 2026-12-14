import Link from "next/link";
import { createClass, linkClass, unlinkClass, updateClass } from "@/app/actions/teacher";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Badge, Card, Field, PageTitle, SectionTitle, btn, input } from "@/components/ui";
import { hhmm, sendBlockReason, withJosa, type ExchangeSettings } from "@/lib/rules";
import { requireTeacher } from "@/lib/session";

interface Step {
  title: string;
  detail: string;
  done: boolean;
  href?: string;
  cta: string;
}

export default async function TeacherHome() {
  const { sb, myClass } = await requireTeacher();

  if (!myClass) {
    return (
      <div className="mx-auto max-w-xl">
        <PageTitle hint="학급을 만들면 학생 입장과 짝 학급 연결에 쓰는 학급코드가 생겨요.">먼저 내 학급을 만들어요</PageTitle>
        <Card>
          <ActionForm action={createClass}>
            <Field label="학급 이름" hint="선생님들에게만 보여요. 학생에게는 상대 학교가 드러나지 않아요.">
              <input name="name" required placeholder="예: ○○초 6학년 2반" className={input} autoFocus />
            </Field>
            <Field label="우리 반이 읽을 책">
              <input name="book_title" placeholder="책 제목 (나중에 써도 돼요)" className={input} />
            </Field>
            <SubmitButton className={`${btn.primary} px-6`}>학급 만들기</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    );
  }

  const [{ data: classes }, { data: students }, { data: rooms }, { data: exchange }] = await Promise.all([
    sb.from("classes").select("id, name, book_title, teacher_email, code").order("created_at"),
    sb.from("students").select("id, class_id, character_name"),
    sb.from("rooms").select("student_a, student_b"),
    myClass.exchange_id
      ? sb.from("exchanges").select("send_start, send_end, weekdays_only, talk_start, talk_end, paused").eq("id", myClass.exchange_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const partner = classes?.find((c) => c.id !== myClass.id);
  const mine = (students ?? []).filter((s) => s.class_id === myClass.id);
  const noCharacter = mine.filter((s) => !s.character_name).length;
  const paired = new Set((rooms ?? []).flatMap((r) => [r.student_a, r.student_b]));
  const unpaired = (students ?? []).filter((s) => !paired.has(s.id)).length;
  const settings = exchange as ExchangeSettings | null;
  const blocked = settings ? sendBlockReason(settings) : null;

  const steps: Step[] = [
    { title: "내 학급 만들기", detail: `학급코드 ${myClass.code}`, done: true, cta: "" },
    {
      title: "짝 학급과 연결하기",
      detail: partner ? `${withJosa(partner.name, "과", "와")} 연결됨` : "짝 학급 선생님께 받은 학급코드를 오른쪽에 넣어요.",
      done: !!partner,
      cta: "",
    },
    {
      title: "학생 계정 만들고 쪽지 인쇄하기",
      detail: mine.length ? `${mine.length}명 발급함` : "닉네임만 적으면 비밀번호가 자동으로 만들어져요.",
      done: mine.length > 0,
      href: "/teacher/students",
      cta: "학생 계정 만들기",
    },
    {
      title: "학생마다 맡을 인물 정하기",
      detail: mine.length === 0 ? "학생 계정을 먼저 만들어요." : noCharacter ? `${noCharacter}명 남았어요.` : "모두 정했어요.",
      done: mine.length > 0 && noCharacter === 0,
      href: "/teacher/students",
      cta: "인물 정하기",
    },
    {
      title: "짝 짓기",
      detail: !partner ? "짝 학급과 먼저 연결해요." : (students ?? []).length === 0 ? "두 반 학생 계정이 있어야 해요." : unpaired ? `짝이 없는 학생 ${unpaired}명` : "모든 학생에게 짝이 있어요.",
      done: !!partner && (students ?? []).length > 0 && unpaired === 0,
      href: "/teacher/pairs",
      cta: "짝 짓기",
    },
    {
      title: "톡 시간 확인하기",
      detail: settings ? `${settings.weekdays_only ? "평일 " : "매일 "}${hhmm(settings.send_start)}~${hhmm(settings.send_end)}${settings.paused ? " (일시정지 중)" : ""}` : "짝 학급과 연결하면 정할 수 있어요.",
      done: !!settings && !settings.paused,
      href: "/teacher/settings",
      cta: "톡 시간 보기",
    },
  ];
  const next = steps.find((s) => !s.done);

  return (
    <div className="grid grid-cols-[1fr_24rem] gap-10">
      <div>
        <PageTitle hint={next ? "아래 순서대로 하면 톡을 시작할 수 있어요." : "준비가 끝났어요. 대화 현황에서 톡이 오가는 모습을 볼 수 있어요."}>
          {next ? `다음 할 일: ${next.title}` : "톡을 시작할 준비가 됐어요"}
        </PageTitle>
        <ol className="overflow-hidden rounded-2xl border border-line bg-white">
          {steps.map((s, i) => {
            const isNext = s === next;
            return (
              <li key={s.title} className={`flex items-center gap-4 border-b border-line px-5 py-4 last:border-b-0 ${isNext ? "bg-marker-tint" : ""}`}>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-lg ${
                    s.done ? "bg-mint text-white" : isNext ? "bg-pencil text-white" : "bg-paper-deep text-ink-soft"
                  }`}
                  aria-label={s.done ? "완료" : undefined}
                >
                  {s.done ? (
                    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  ) : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`font-bold ${s.done ? "text-ink-soft" : ""}`}>{s.title}</p>
                  <p className="text-sm text-ink-soft">{s.detail}</p>
                </div>
                {s.href && (isNext || s.done) && (
                  <Link href={s.href} className={isNext ? btn.primary : btn.ghost}>
                    {isNext ? s.cta : "다시 보기"}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
        {!next && (
          <div className="mt-6 flex gap-3">
            <Link href="/teacher/monitor" className={btn.primary}>대화 현황 보기</Link>
            {blocked && <Badge tone="slate">지금은 톡 시간이 아니에요: {blocked}</Badge>}
          </div>
        )}
      </div>

      <aside className="space-y-6">
        <Card>
          <p className="text-sm font-semibold text-ink-soft">우리 반 학급코드</p>
          <p className="mt-1 font-display text-5xl tracking-[0.12em] text-pencil">{myClass.code}</p>
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">학생이 입장할 때, 그리고 짝 학급 선생님이 연결할 때 써요.</p>
        </Card>

        <Card>
          <SectionTitle aside={partner ? <Badge tone="green">연결됨</Badge> : undefined}>짝 학급</SectionTitle>
          {partner ? (
            <div className="space-y-3">
              <dl className="grid grid-cols-[4.5rem_1fr] gap-y-1.5 text-sm">
                <dt className="text-ink-soft">학급</dt><dd className="font-semibold">{partner.name}</dd>
                <dt className="text-ink-soft">선생님</dt><dd>{partner.teacher_email}</dd>
                <dt className="text-ink-soft">읽을 책</dt><dd>{partner.book_title || "아직 정하지 않음"}</dd>
                <dt className="text-ink-soft">학급코드</dt><dd>{partner.code}</dd>
              </dl>
              <ActionForm action={unlinkClass} confirm="짝 학급 연결을 해제할까요? 짝을 모두 푼 뒤에만 해제할 수 있어요." className="">
                <button className="text-xs text-ink-faint underline hover:text-alert">연결 해제</button>
              </ActionForm>
            </div>
          ) : (
            <ActionForm action={linkClass}>
              <p className="text-sm leading-relaxed text-ink-soft">한 분만 입력하면 두 학급이 함께 연결돼요.</p>
              <Field label="짝 학급의 학급코드">
                <input name="code" required maxLength={6} className={`${input} text-center text-xl font-bold uppercase tracking-[0.3em]`} />
              </Field>
              <SubmitButton className={`${btn.primary} w-full`}>짝 학급과 연결하기</SubmitButton>
            </ActionForm>
          )}
        </Card>

        <Card>
          <SectionTitle>우리 반 정보</SectionTitle>
          <ActionForm action={updateClass} className="space-y-3">
            <Field label="학급 이름">
              <input name="name" defaultValue={myClass.name} required className={input} />
            </Field>
            <Field label="우리 반이 읽을 책">
              <input name="book_title" defaultValue={myClass.book_title ?? ""} className={input} />
            </Field>
            <SubmitButton className={btn.secondary}>정보 저장</SubmitButton>
          </ActionForm>
        </Card>
      </aside>
    </div>
  );
}
