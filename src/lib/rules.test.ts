import { describe, expect, it } from "vitest";
import {
  RuleEngine,
  type RuleInput,
  type RuleMember,
  lastDayOfMonth,
  todayKST,
  validateDormancy,
} from "./rules";

const A: RuleMember = { id: "a", joinedAt: "2025-06-10", status: "active" };

/** 2026년 매달 15일에 정모가 1회씩 있다 */
function meetings2026() {
  return Array.from({ length: 12 }, (_, i) => ({
    id: `m${i + 1}`,
    date: `2026-${String(i + 1).padStart(2, "0")}-15`,
  }));
}

/** absent에 없는 달은 모두 참석 */
function input(absent: number[], today: string, extra: Partial<RuleInput> = {}): RuleInput {
  const ms = meetings2026();
  return {
    members: [A],
    meetings: ms,
    attendance: ms.filter((_, i) => !absent.includes(i + 1)).map((m) => ({ meetingId: m.id, memberId: "a" })),
    dormancies: [],
    cancellations: [],
    decisions: [],
    today,
    ...extra,
  };
}

const judge = (inp: RuleInput, member = inp.members[0]) => new RuleEngine(inp).judge(member);

describe("주의 부여와 소멸 (R3, R4)", () => {
  it("1월 불참 → 2/1에 주의, 7/31까지 유효", () => {
    const j = judge(input([1], "2026-02-01"));
    expect(j.warnings).toHaveLength(1);
    expect(j.warnings[0]).toMatchObject({ absenceMonth: "2026-01", issuedOn: "2026-02-01", expiresOn: "2026-07-31", status: "active" });
  });

  it("마감 전(1월 중)에는 주의가 없다", () => {
    expect(judge(input([1], "2026-01-31")).warnings).toHaveLength(0);
  });

  it("7/31에는 유효, 8/1에 소멸", () => {
    expect(judge(input([1], "2026-07-31")).warnings[0]).toMatchObject({ status: "active", daysLeft: 0 });
    expect(judge(input([1], "2026-08-01")).warnings[0].status).toBe("expired");
  });

  it("9월 불참 → 다음 해 3/31까지 유효", () => {
    const j = judge(input([9], "2026-10-05"));
    expect(j.warnings[0].expiresOn).toBe("2027-03-31");
  });
});

describe("강퇴 대상 판정 (R5, R6)", () => {
  it("1월, 4월 불참 → 강퇴 대상", () => {
    const j = judge(input([1, 4], "2026-05-01"));
    expect(j.activeWarningCount).toBe(2);
    expect(j.pendingExpulsion).toBe("2026-04");
  });

  it("1월, 7월 불참 → 2회 누적 (관찰 기간 2~7월)", () => {
    expect(judge(input([1, 7], "2026-08-01")).pendingExpulsion).toBe("2026-07");
  });

  it("1월, 8월 불참 → 누적 아님", () => {
    const j = judge(input([1, 8], "2026-09-01"));
    expect(j.pendingExpulsion).toBeNull();
    expect(j.activeWarningCount).toBe(1);
  });

  it("관리자가 보류하면 대기 목록에서 빠지고, 이후 또 불참하면 다시 대상", () => {
    const decisions = [{ memberId: "a", triggerMonth: "2026-04", decision: "held" as const }];
    expect(judge(input([1, 4], "2026-05-01", { decisions })).pendingExpulsion).toBeNull();
    expect(judge(input([1, 4, 6], "2026-07-01", { decisions })).pendingExpulsion).toBe("2026-06");
  });

  it("취소된 주의는 누적에 세지 않는다", () => {
    const cancellations = [{ memberId: "a", absenceMonth: "2026-01" }];
    const j = judge(input([1, 4], "2026-05-01", { cancellations }));
    expect(j.pendingExpulsion).toBeNull();
    expect(j.warnings[0].status).toBe("cancelled");
  });

  it("강퇴 확정된 회원은 강퇴월부터 판정하지 않는다", () => {
    const m: RuleMember = { ...A, status: "expelled", expelledAt: "2026-05-03" };
    const j = judge(input([1, 4, 5, 6], "2026-08-01", { members: [m] }), m);
    expect(j.warnings.map((w) => w.absenceMonth)).toEqual(["2026-01", "2026-04"]);
    expect(j.pendingExpulsion).toBeNull();
  });
});

describe("판정 제외 (R1, R7, R8, R9, R10)", () => {
  it("정모가 없는 달은 판정하지 않는다", () => {
    const inp = input([], "2026-05-01");
    inp.meetings = inp.meetings.filter((m) => m.id !== "m3");
    expect(judge(inp).warnings).toHaveLength(0);
  });

  it("한 달에 정모가 여러 번이면 한 번만 참석해도 충족", () => {
    const inp = input([], "2026-02-01");
    inp.meetings.push({ id: "m1b", date: "2026-01-28" });
    expect(judge(inp).warnings).toHaveLength(0);
  });

  it("가입월은 제외, 다음 달부터 판정", () => {
    const m: RuleMember = { id: "b", joinedAt: "2026-03-20", status: "active" };
    const inp = input([], "2026-05-01", { members: [m], attendance: [] });
    expect(judge(inp, m).warnings.map((w) => w.absenceMonth)).toEqual(["2026-04"]);
  });

  it("휴면 기간은 제외되고, 기존 주의의 소멸일은 그대로", () => {
    const dormancies = [{ memberId: "a", startMonth: "2026-03", endMonth: "2026-04" }];
    const j = judge(input([1, 3, 4], "2026-05-01", { dormancies }));
    expect(j.warnings.map((w) => w.absenceMonth)).toEqual(["2026-01"]);
    expect(j.warnings[0].expiresOn).toBe("2026-07-31");
  });

  it("출석을 소급 수정하면 주의가 사라진다", () => {
    const inp = input([1, 4], "2026-05-01");
    expect(judge(inp).pendingExpulsion).toBe("2026-04");
    inp.attendance.push({ meetingId: "m4", memberId: "a" });
    const j = judge(inp);
    expect(j.pendingExpulsion).toBeNull();
    expect(j.warnings).toHaveLength(1);
  });

  it("진행 중인 달 상태", () => {
    const e = new RuleEngine(input([5], "2026-05-20"));
    expect(e.monthStatus(A, "2026-05")).toBe("open-pending");
    expect(e.monthStatus(A, "2026-04")).toBe("met");
  });
});

describe("휴면 검증 (§4.4)", () => {
  it("정상", () => {
    expect(validateDormancy({ startMonth: "2026-12", endMonth: "2027-02" }, [], "2026-12")).toBeNull();
  });
  it("지난달 소급 불가", () => {
    expect(validateDormancy({ startMonth: "2026-11", endMonth: "2026-12" }, [], "2026-12")).toMatch(/지난달/);
  });
  it("1회 최대 3개월", () => {
    expect(validateDormancy({ startMonth: "2026-12", endMonth: "2027-03" }, [], "2026-12")).toMatch(/최대 3개월/);
  });
  it("12개월 합계 최대 6개월", () => {
    const existing = [
      { memberId: "a", startMonth: "2026-06", endMonth: "2026-08" },
      { memberId: "a", startMonth: "2026-12", endMonth: "2027-02" },
    ];
    expect(validateDormancy({ startMonth: "2027-04", endMonth: "2027-04" }, existing, "2026-12")).toMatch(/합계/);
    expect(validateDormancy({ startMonth: "2027-06", endMonth: "2027-06" }, existing, "2026-12")).toBeNull();
  });
  it("겹치는 기간 불가", () => {
    const existing = [{ memberId: "a", startMonth: "2027-01", endMonth: "2027-02" }];
    expect(validateDormancy({ startMonth: "2026-12", endMonth: "2027-01" }, existing, "2026-12")).toMatch(/겹칩니다/);
  });
  it("강퇴 대상은 지정 불가 (D8)", () => {
    expect(validateDormancy({ startMonth: "2026-12", endMonth: "2026-12" }, [], "2026-12", { pendingExpulsion: true })).toMatch(/D8/);
  });
});

describe("날짜 유틸", () => {
  it("말일", () => {
    expect(lastDayOfMonth("2028-02")).toBe("2028-02-29");
    expect(lastDayOfMonth("2026-02")).toBe("2026-02-28");
  });
  it("KST 기준 날짜", () => {
    expect(todayKST(new Date("2026-07-31T15:00:00Z"))).toBe("2026-08-01");
  });
});
