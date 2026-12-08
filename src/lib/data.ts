import { cache } from "react";
import { getSession } from "./auth";
import type { Supabase } from "./supabase/server";
import {
  RuleEngine,
  todayKST,
  type MemberJudgement,
  type RuleAttendance,
  type RuleCancellation,
  type RuleDecision,
  type RuleDormancy,
  type RuleMeeting,
  type RuleMember,
} from "./rules";

export interface Member {
  id: string;
  name: string;
  nickname: string | null;
  joined_at: string;
  status: "active" | "expelled";
  expelled_at: string | null;
}
export interface Meeting {
  id: string;
  date: string;
  start_time: string | null;
  location: string | null;
  title: string;
  memo: string | null;
}
export interface Dormancy {
  id: string;
  member_id: string;
  start_month: string;
  end_month: string;
}
export interface Cancellation {
  member_id: string;
  absence_month: string;
  reason: string;
  cancelled_by: string | null;
  created_at: string;
}
export interface Decision {
  member_id: string;
  trigger_month: string;
  decision: "confirmed" | "held";
  reason: string | null;
  decided_by: string | null;
  decided_at: string;
}

/** Supabase는 한 번에 최대 1000행을 돌려주므로 나눠서 모두 가져온다 */
async function fetchAll<T>(sb: Supabase, table: string, columns: string): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await sb
      .from(table)
      .select(columns)
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`);
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < pageSize) return rows;
  }
}

export interface Club {
  today: string;
  members: Member[];
  meetings: Meeting[];
  attendance: { meeting_id: string; member_id: string }[];
  dormancies: Dormancy[];
  cancellations: Cancellation[];
  decisions: Decision[];
  engine: RuleEngine;
  judgements: Map<string, MemberJudgement>;
  ruleMember: (m: Member) => RuleMember;
}

/** 화면에 필요한 모든 기록을 읽고 규정 엔진으로 판정한다 (회원 ~200명 규모 기준) */
export const loadClub = cache(async (): Promise<Club> => {
  const { sb } = await getSession();
  const [members, meetings, attendance, dormancies, cancellations, decisions] = await Promise.all([
    fetchAll<Member>(sb, "members", "id,name,nickname,joined_at,status,expelled_at"),
    fetchAll<Meeting>(sb, "meetings", "id,date,start_time,location,title,memo"),
    fetchAll<{ meeting_id: string; member_id: string }>(sb, "attendance", "meeting_id,member_id"),
    fetchAll<Dormancy>(sb, "dormancies", "id,member_id,start_month,end_month"),
    fetchAll<Cancellation>(sb, "warning_cancellations", "member_id,absence_month,reason,cancelled_by,created_at"),
    fetchAll<Decision>(sb, "expulsion_decisions", "member_id,trigger_month,decision,reason,decided_by,decided_at"),
  ]);
  members.sort((a, b) => a.name.localeCompare(b.name, "ko"));
  meetings.sort((a, b) => (a.date + (a.start_time ?? "")).localeCompare(b.date + (b.start_time ?? "")));

  const ruleMember = (m: Member): RuleMember => ({
    id: m.id,
    joinedAt: m.joined_at,
    status: m.status,
    expelledAt: m.expelled_at,
  });
  const today = todayKST();
  const engine = new RuleEngine({
    today,
    members: members.map(ruleMember),
    meetings: meetings.map((m): RuleMeeting => ({ id: m.id, date: m.date })),
    attendance: attendance.map((a): RuleAttendance => ({ meetingId: a.meeting_id, memberId: a.member_id })),
    dormancies: dormancies.map(
      (d): RuleDormancy => ({ id: d.id, memberId: d.member_id, startMonth: d.start_month, endMonth: d.end_month }),
    ),
    cancellations: cancellations.map((c): RuleCancellation => ({ memberId: c.member_id, absenceMonth: c.absence_month })),
    decisions: decisions.map(
      (d): RuleDecision => ({ memberId: d.member_id, triggerMonth: d.trigger_month, decision: d.decision }),
    ),
  });
  return {
    today,
    members,
    meetings,
    attendance,
    dormancies,
    cancellations,
    decisions,
    engine,
    judgements: engine.judgeAll(),
    ruleMember,
  };
});

export function displayName(m: Pick<Member, "name" | "nickname">) {
  return m.nickname ? `${m.name} (${m.nickname})` : m.name;
}
