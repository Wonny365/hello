/**
 * 모임 규정 엔진 (PRD §4).
 *
 * 주의·강퇴 대상은 DB에 저장하지 않고 출석/정모/휴면 기록에서 매번 계산한다.
 * 그래서 출석을 소급 수정하거나(R10) 회원을 삭제하면(R11) 결과가 자동으로 맞춰지고,
 * 같은 달을 몇 번 계산해도 결과가 같다(B-3 멱등성).
 * DB에 저장하는 것은 관리자의 결정(주의 취소, 강퇴 확정/보류)뿐이다.
 */

export type MonthKey = string; // 'YYYY-MM'
export type DateKey = string; // 'YYYY-MM-DD'

export const WARNING_MONTHS = 6;
export const EXPULSION_THRESHOLD = 2;
export const DORMANCY_MAX_SPAN = 3;
export const DORMANCY_MAX_PER_YEAR = 6;

// ---------- 날짜/월 유틸 (KST 기준) ----------

export function monthIndex(m: MonthKey): number {
  const [y, mo] = m.split("-").map(Number);
  return y * 12 + (mo - 1);
}

export function monthFromIndex(i: number): MonthKey {
  const y = Math.floor(i / 12);
  const mo = (i % 12) + 1;
  return `${y}-${String(mo).padStart(2, "0")}`;
}

export function addMonths(m: MonthKey, n: number): MonthKey {
  return monthFromIndex(monthIndex(m) + n);
}

export function monthOf(d: DateKey): MonthKey {
  return d.slice(0, 7);
}

export function lastDayOfMonth(m: MonthKey): DateKey {
  const [y, mo] = m.split("-").map(Number);
  const day = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return `${m}-${String(day).padStart(2, "0")}`;
}

/** 지금 한국 날짜 'YYYY-MM-DD' */
export function todayKST(now: Date = new Date()): DateKey {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function daysBetween(from: DateKey, to: DateKey): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export function formatMonth(m: MonthKey): string {
  const [y, mo] = m.split("-").map(Number);
  return `${y}년 ${mo}월`;
}

// ---------- 입력 타입 ----------

export interface RuleMember {
  id: string;
  joinedAt: DateKey;
  status: "active" | "expelled";
  expelledAt?: DateKey | null;
}
export interface RuleMeeting {
  id: string;
  date: DateKey;
}
export interface RuleAttendance {
  meetingId: string;
  memberId: string;
}
export interface RuleDormancy {
  id?: string;
  memberId: string;
  startMonth: MonthKey;
  endMonth: MonthKey;
}
export interface RuleCancellation {
  memberId: string;
  absenceMonth: MonthKey;
}
export interface RuleDecision {
  memberId: string;
  triggerMonth: MonthKey;
  decision: "confirmed" | "held";
}

export interface RuleInput {
  members: RuleMember[];
  meetings: RuleMeeting[];
  attendance: RuleAttendance[];
  dormancies: RuleDormancy[];
  cancellations: RuleCancellation[];
  decisions: RuleDecision[];
  today: DateKey;
}

// ---------- 출력 타입 ----------

export type MonthStatus =
  | "met" // 의무 충족
  | "missed" // 불참 (마감된 달이면 주의)
  | "dormant" // 휴면으로 제외
  | "join-month" // 가입월 제외
  | "not-member" // 가입 전 / 강퇴 후
  | "no-meeting" // 정모 없는 달
  | "open-met" // 진행 중인 달, 이미 참석
  | "open-pending"; // 진행 중인 달, 아직 미참석

export interface WarningInfo {
  absenceMonth: MonthKey;
  issuedOn: DateKey; // 다음 달 1일
  expiresOn: DateKey; // M+6월 말일
  status: "active" | "expired" | "cancelled";
  daysLeft: number; // active일 때 남은 일수 (소멸일 당일 = 0)
}

export interface MemberJudgement {
  memberId: string;
  warnings: WarningInfo[]; // 오래된 순
  activeWarningCount: number;
  /** 관리자 결정을 기다리는 강퇴 대상 트리거 월 (없으면 null) */
  pendingExpulsion: MonthKey | null;
  dormantNow: RuleDormancy | null;
}

// ---------- 계산 ----------

export class RuleEngine {
  readonly currentMonth: MonthKey;
  private meetingsByMonth = new Map<MonthKey, RuleMeeting[]>();
  private attended = new Set<string>(); // `${meetingId}|${memberId}`
  private dormByMember = new Map<string, RuleDormancy[]>();
  private cancelled = new Set<string>(); // `${memberId}|${month}`
  private decided = new Map<string, RuleDecision["decision"]>(); // `${memberId}|${month}`

  constructor(private input: RuleInput) {
    this.currentMonth = monthOf(input.today);
    for (const mt of input.meetings) {
      const m = monthOf(mt.date);
      if (!this.meetingsByMonth.has(m)) this.meetingsByMonth.set(m, []);
      this.meetingsByMonth.get(m)!.push(mt);
    }
    for (const a of input.attendance) this.attended.add(`${a.meetingId}|${a.memberId}`);
    for (const d of input.dormancies) {
      if (!this.dormByMember.has(d.memberId)) this.dormByMember.set(d.memberId, []);
      this.dormByMember.get(d.memberId)!.push(d);
    }
    for (const c of input.cancellations) this.cancelled.add(`${c.memberId}|${c.absenceMonth}`);
    for (const d of input.decisions) this.decided.set(`${d.memberId}|${d.triggerMonth}`, d.decision);
  }

  meetingsIn(m: MonthKey): RuleMeeting[] {
    return this.meetingsByMonth.get(m) ?? [];
  }

  hasAttended(meetingId: string, memberId: string): boolean {
    return this.attended.has(`${meetingId}|${memberId}`);
  }

  dormancyAt(memberId: string, m: MonthKey): RuleDormancy | null {
    const mi = monthIndex(m);
    return (
      (this.dormByMember.get(memberId) ?? []).find(
        (d) => monthIndex(d.startMonth) <= mi && mi <= monthIndex(d.endMonth),
      ) ?? null
    );
  }

  monthStatus(member: RuleMember, m: MonthKey): MonthStatus {
    const mi = monthIndex(m);
    const joinMi = monthIndex(monthOf(member.joinedAt));
    if (mi < joinMi) return "not-member";
    if (member.status === "expelled" && member.expelledAt && mi >= monthIndex(monthOf(member.expelledAt)))
      return "not-member";
    if (mi > monthIndex(this.currentMonth)) return "not-member";
    if (mi === joinMi) return "join-month"; // R8
    if (this.dormancyAt(member.id, m)) return "dormant"; // R9
    const meetings = this.meetingsIn(m);
    const open = m === this.currentMonth;
    const met = meetings.some((mt) => this.hasAttended(mt.id, member.id)); // R1
    if (open) return met ? "open-met" : "open-pending";
    if (meetings.length === 0) return "no-meeting"; // R7
    return met ? "met" : "missed";
  }

  judge(member: RuleMember): MemberJudgement {
    const warnings: WarningInfo[] = [];
    const joinMi = monthIndex(monthOf(member.joinedAt));
    const lastClosed = monthIndex(this.currentMonth) - 1;
    for (let mi = joinMi + 1; mi <= lastClosed; mi++) {
      const m = monthFromIndex(mi);
      if (this.monthStatus(member, m) !== "missed") continue; // R2, R3
      const expiresOn = lastDayOfMonth(addMonths(m, WARNING_MONTHS)); // R4
      const isCancelled = this.cancelled.has(`${member.id}|${m}`);
      const status: WarningInfo["status"] = isCancelled
        ? "cancelled"
        : this.input.today <= expiresOn
          ? "active"
          : "expired";
      warnings.push({
        absenceMonth: m,
        issuedOn: `${addMonths(m, 1)}-01`,
        expiresOn,
        status,
        daysLeft: status === "active" ? daysBetween(this.input.today, expiresOn) : 0,
      });
    }

    // R5: 관찰 기간(M+1 ~ M+6) 안에 다시 불참하면 2회 누적
    let pendingExpulsion: MonthKey | null = null;
    if (member.status !== "expelled") {
      const counted = warnings.filter((w) => w.status !== "cancelled");
      for (const w of counted) {
        const wi = monthIndex(w.absenceMonth);
        const overlapping = counted.filter((p) => {
          const pi = monthIndex(p.absenceMonth);
          return pi < wi && wi <= pi + WARNING_MONTHS;
        });
        if (overlapping.length + 1 >= EXPULSION_THRESHOLD && !this.decided.has(`${member.id}|${w.absenceMonth}`)) {
          pendingExpulsion = w.absenceMonth; // R6: 관리자 확정 대기 (가장 최근 것)
        }
      }
    }

    return {
      memberId: member.id,
      warnings,
      activeWarningCount: warnings.filter((w) => w.status === "active").length,
      pendingExpulsion,
      dormantNow: this.dormancyAt(member.id, this.currentMonth),
    };
  }

  judgeAll(): Map<string, MemberJudgement> {
    return new Map(this.input.members.map((m) => [m.id, this.judge(m)]));
  }
}

// ---------- 휴면 검증 (PRD §4.4) ----------

export function validateDormancy(
  candidate: { startMonth: MonthKey; endMonth: MonthKey },
  existing: RuleDormancy[], // 같은 회원의 다른 휴면들
  currentMonth: MonthKey,
  opts: { pendingExpulsion?: boolean; expelled?: boolean } = {},
): string | null {
  if (!/^\d{4}-\d{2}$/.test(candidate.startMonth) || !/^\d{4}-\d{2}$/.test(candidate.endMonth))
    return "시작월과 종료월을 입력해 주세요.";
  if (opts.expelled) return "강퇴된 회원은 휴면으로 지정할 수 없습니다.";
  if (opts.pendingExpulsion) return "강퇴 대상인 회원은 휴면으로 지정할 수 없습니다. (D8)";
  const s = monthIndex(candidate.startMonth);
  const e = monthIndex(candidate.endMonth);
  if (s < monthIndex(currentMonth)) return "지난달로 거슬러 올라가 휴면을 지정할 수 없습니다. (D2)";
  if (e < s) return "종료월은 시작월보다 빠를 수 없습니다.";
  if (e - s + 1 > DORMANCY_MAX_SPAN) return `휴면은 한 번에 최대 ${DORMANCY_MAX_SPAN}개월까지 지정할 수 있습니다. (D3)`;

  const months = new Set<number>();
  for (const d of existing) {
    const ds = monthIndex(d.startMonth);
    const de = monthIndex(d.endMonth);
    if (ds <= e && s <= de) return "이미 지정된 휴면 기간과 겹칩니다.";
    for (let i = ds; i <= de; i++) months.add(i);
  }
  for (let i = s; i <= e; i++) months.add(i);
  // 새 휴면 달이 들어가는 모든 12개월 구간에서 합계 ≤ 6
  for (let end = s; end <= e + 11; end++) {
    let sum = 0;
    for (let i = end - 11; i <= end; i++) if (months.has(i)) sum++;
    if (sum > DORMANCY_MAX_PER_YEAR)
      return `최근 12개월 동안 휴면 합계는 최대 ${DORMANCY_MAX_PER_YEAR}개월입니다. (D3)`;
  }
  return null;
}
