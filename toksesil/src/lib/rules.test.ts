import { describe, expect, it } from "vitest";
import { autoPair, csvCell, withJosa, pairStatus, parseNicknames, sendBlockReason, tempPassword, weekdaysBetween, type ExchangeSettings } from "./rules";

const base: ExchangeSettings = {
  send_start: "08:00:00",
  send_end: "15:00:00",
  weekdays_only: true,
  talk_start: null,
  talk_end: null,
  paused: false,
};
// 2027-04-21은 수요일
const kst = (s: string) => new Date(`${s}+09:00`);

describe("사용 시간 제한", () => {
  it("평일 08:00~15:00에는 보낼 수 있다", () => {
    expect(sendBlockReason(base, kst("2027-04-21T08:00:00"))).toBeNull();
    expect(sendBlockReason(base, kst("2027-04-21T14:59:00"))).toBeNull();
  });
  it("시간 밖에는 막는다", () => {
    expect(sendBlockReason(base, kst("2027-04-21T07:59:00"))).toContain("08:00~15:00");
    expect(sendBlockReason(base, kst("2027-04-21T15:00:00"))).toContain("08:00~15:00");
    expect(sendBlockReason(base, kst("2027-04-21T22:00:00"))).toContain("08:00~15:00");
  });
  it("주말에는 막는다 (설정으로 풀 수 있음)", () => {
    expect(sendBlockReason(base, kst("2027-04-24T10:00:00"))).toContain("주말");
    expect(sendBlockReason({ ...base, weekdays_only: false }, kst("2027-04-24T10:00:00"))).toBeNull();
  });
  it("교사가 바꾼 시간과 기간, 일시정지를 따른다", () => {
    const e = { ...base, send_start: "09:10", send_end: "09:40" };
    expect(sendBlockReason(e, kst("2027-04-21T09:20:00"))).toBeNull();
    expect(sendBlockReason(e, kst("2027-04-21T10:00:00"))).toContain("09:10~09:40");
    expect(sendBlockReason({ ...base, talk_start: "2027-04-22" }, kst("2027-04-21T10:00:00"))).toContain("시작");
    expect(sendBlockReason({ ...base, talk_end: "2027-04-20" }, kst("2027-04-21T10:00:00"))).toContain("끝났");
    expect(sendBlockReason({ ...base, paused: true }, kst("2027-04-21T10:00:00"))).toContain("멈췄");
    expect(sendBlockReason(null)).toContain("연결");
  });
  it("서버가 UTC여도 한국 시간으로 판단한다", () => {
    expect(sendBlockReason(base, new Date("2027-04-21T00:30:00Z"))).toBeNull(); // KST 09:30
    expect(sendBlockReason(base, new Date("2027-04-21T07:00:00Z"))).not.toBeNull(); // KST 16:00
  });
});

describe("멈춘 대화", () => {
  it("평일만 센다", () => {
    expect(weekdaysBetween(kst("2027-04-23T10:00:00"), kst("2027-04-26T10:00:00"))).toBe(1); // 금 → 월
    expect(weekdaysBetween(kst("2027-04-21T10:00:00"), kst("2027-04-21T14:00:00"))).toBe(0);
  });
  it("상태", () => {
    const now = kst("2027-04-23T10:00:00"); // 금
    expect(pairStatus(null, now)).toBe("new");
    expect(pairStatus(kst("2027-04-23T08:30:00").toISOString(), now)).toBe("ok");
    expect(pairStatus(kst("2027-04-22T08:30:00").toISOString(), now)).toBe("waiting");
    expect(pairStatus(kst("2027-04-21T08:30:00").toISOString(), now)).toBe("stalled");
    expect(pairStatus(kst("2027-04-23T14:00:00").toISOString(), kst("2027-04-26T09:00:00"))).toBe("waiting"); // 주말 건너뜀
  });
});

describe("자동 짝 짓기", () => {
  const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${p}${i + 1}` }));
  it("인원이 같으면 1:1", () => {
    expect(autoPair(ids("a", 3), ids("b", 3), [])).toEqual([
      ["a1", "b1"],
      ["a2", "b2"],
      ["a3", "b3"],
    ]);
  });
  it("남는 학생은 상대 학급 학생에게 1:2로 붙인다", () => {
    const r = autoPair(ids("a", 5), ids("b", 3), []);
    expect(r).toHaveLength(5);
    expect(r.slice(3)).toEqual([
      ["a4", "b1"],
      ["a5", "b2"],
    ]);
    expect(autoPair(ids("a", 2), ids("b", 3), [])[2]).toEqual(["a1", "b3"]);
  });
  it("이미 짝이 있는 학생은 건너뛴다", () => {
    expect(autoPair(ids("a", 2), ids("b", 2), [{ student_a: "a1", student_b: "b2" }])).toEqual([["a2", "b1"]]);
  });
  it("상대 학급이 비어 있으면 아무것도 하지 않는다", () => {
    expect(autoPair(ids("a", 2), [], [])).toEqual([]);
  });
});

describe("기타", () => {
  it("임시 비밀번호는 숫자 6자리", () => expect(tempPassword()).toMatch(/^\d{6}$/));
  it("닉네임 정리", () => expect(parseNicknames(" 별빛 \n\n바람  돌이\n별빛")).toEqual(["별빛", "바람 돌이"]));
  it("CSV 칸", () => {
    expect(csvCell('그가 "안녕" 했다, 그리고')).toBe('"그가 ""안녕"" 했다, 그리고"');
    expect(csvCell(null)).toBe("");
  });
});

describe("조사", () => {
  it("받침에 따라 고른다", () => {
    expect(withJosa("잎싹", "과", "와")).toBe("잎싹과");
    expect(withJosa("제제", "과", "와")).toBe("제제와");
    expect(withJosa("6학년 3반", "과", "와")).toBe("6학년 3반과");
    expect(withJosa("Tom", "과", "와")).toBe("Tom과(와)");
  });
});
