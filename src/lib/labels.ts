import type { MonthKey, MonthStatus } from "./rules";

export const statusLabel: Record<MonthStatus, { icon: string; text: string }> = {
  met: { icon: "✅", text: "충족" },
  missed: { icon: "❌", text: "불참" },
  dormant: { icon: "💤", text: "휴면" },
  "join-month": { icon: "➖", text: "가입월" },
  "not-member": { icon: "", text: "" },
  "no-meeting": { icon: "·", text: "정모 없음" },
  "open-met": { icon: "✅", text: "참석" },
  "open-pending": { icon: "⏳", text: "아직 미참석" },
};

export function parseMonth(v: string | string[] | undefined, fallback: MonthKey): MonthKey {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : fallback;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
export function formatDate(d: string, withWeekday = true): string {
  const [y, m, day] = d.split("-").map(Number);
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return withWeekday ? `${m}월 ${day}일 (${wd})` : `${m}월 ${day}일`;
}

export function formatTime(t: string | null): string {
  return t ? t.slice(0, 5) : "";
}
