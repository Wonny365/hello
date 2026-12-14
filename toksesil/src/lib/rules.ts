/**
 * 화면에서 쓰는 순수 규칙들. DB가 최종 판단을 하고(send_block_reason 트리거),
 * 여기서는 같은 규칙으로 입력창을 미리 잠그거나 현황을 표시한다.
 */

export interface ExchangeSettings {
  send_start: string; // "08:00" 또는 "08:00:00"
  send_end: string;
  weekdays_only: boolean;
  talk_start: string | null; // "2027-04-20"
  talk_end: string | null;
  paused: boolean;
}

/** 한국 시간의 날짜·요일·분 */
export function seoulParts(at: Date) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
    weekend: p.weekday === "Sat" || p.weekday === "Sun",
  };
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const hhmm = (t: string) => t.slice(0, 5);

/** DB의 send_block_reason과 같은 규칙. 보낼 수 있으면 null */
export function sendBlockReason(e: ExchangeSettings | null, at: Date = new Date()): string | null {
  if (!e) return "짝 학급이 아직 연결되지 않았어요.";
  const now = seoulParts(at);
  if (e.paused) return "선생님이 톡을 잠시 멈췄어요.";
  if (e.talk_start && now.date < e.talk_start) return "아직 톡 기간이 시작되지 않았어요.";
  if (e.talk_end && now.date > e.talk_end) return "톡 기간이 끝났어요.";
  if (e.weekdays_only && now.weekend) return "주말에는 톡을 읽기만 할 수 있어요.";
  if (now.minutes < toMinutes(e.send_start) || now.minutes >= toMinutes(e.send_end)) {
    return `톡은 ${hhmm(e.send_start)}~${hhmm(e.send_end)}에만 보낼 수 있어요.`;
  }
  return null;
}

/** 두 시각 사이에 지나간 평일 수 (주말은 세지 않음). 멈춘 대화 판정에 쓴다. */
export function weekdaysBetween(from: Date, to: Date): number {
  const start = seoulParts(from).date;
  const end = seoulParts(to).date;
  if (end <= start) return 0;
  let count = 0;
  const d = new Date(`${start}T12:00:00+09:00`);
  for (;;) {
    d.setUTCDate(d.getUTCDate() + 1);
    const p = seoulParts(d);
    if (p.date > end) break;
    if (!p.weekend) count++;
  }
  return count;
}

export const STALL_WEEKDAYS = 2;

export type PairStatus = "new" | "ok" | "waiting" | "stalled";

/**
 * 짝 대화 상태
 * - new: 아직 톡이 없음
 * - stalled: 마지막 톡 뒤로 평일 2일 이상 아무도 보내지 않음
 * - waiting: 마지막 톡이 평일 1일 이상 지났는데 답이 없음
 */
export function pairStatus(lastAt: string | null, now: Date = new Date()): PairStatus {
  if (!lastAt) return "new";
  const days = weekdaysBetween(new Date(lastAt), now);
  if (days >= STALL_WEEKDAYS) return "stalled";
  if (days >= 1) return "waiting";
  return "ok";
}

export interface PairCandidate {
  id: string;
}

/**
 * 자동 짝 짓기: 아직 짝이 없는 학생끼리 순서대로 1:1로 묶고,
 * 한쪽 학급 인원이 더 많아 남는 학생은 상대 학급 학생에게 순서대로 한 명씩 더 붙인다(1:2).
 */
export function autoPair(
  a: PairCandidate[],
  b: PairCandidate[],
  existing: { student_a: string; student_b: string }[],
): [string, string][] {
  const paired = new Set(existing.flatMap((r) => [r.student_a, r.student_b]));
  const freeA = a.filter((s) => !paired.has(s.id));
  const freeB = b.filter((s) => !paired.has(s.id));
  const result: [string, string][] = [];
  const n = Math.min(freeA.length, freeB.length);
  for (let i = 0; i < n; i++) result.push([freeA[i].id, freeB[i].id]);

  const leftover = freeA.length > n ? { side: "a" as const, list: freeA.slice(n) } : { side: "b" as const, list: freeB.slice(n) };
  if (leftover.list.length === 0) return result;

  // 상대 학급에서 짝이 가장 적은 학생부터 붙인다
  const others = leftover.side === "a" ? b : a;
  if (others.length === 0) return result;
  const load = new Map(others.map((s) => [s.id, 0]));
  for (const r of [...existing.map((e) => [e.student_a, e.student_b] as [string, string]), ...result]) {
    for (const id of r) if (load.has(id)) load.set(id, (load.get(id) ?? 0) + 1);
  }
  for (const s of leftover.list) {
    const target = [...others].sort((x, y) => (load.get(x.id) ?? 0) - (load.get(y.id) ?? 0))[0];
    load.set(target.id, (load.get(target.id) ?? 0) + 1);
    result.push(leftover.side === "a" ? [s.id, target.id] : [target.id, s.id]);
  }
  return result;
}

/** 학생 임시 비밀번호: 숫자 6자리 (Supabase 최소 길이 6) */
export function tempPassword(random: () => number = Math.random): string {
  return Array.from({ length: 6 }, () => Math.floor(random() * 10)).join("");
}

/** 닉네임 입력란: 줄마다 하나, 공백 정리, 중복 제거 */
export function parseNicknames(input: string): string[] {
  return [...new Set(input.split("\n").map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean))];
}

/** CSV 한 칸 */
export function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 받침에 맞는 조사: withJosa("잎싹", "과", "와") → "잎싹과" */
export function withJosa(word: string, batchim: string, noBatchim: string): string {
  const last = word.trim().at(-1) ?? "";
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return `${word}${batchim}(${noBatchim})`; // 한글이 아니면 둘 다 적는다
  return word + (code % 28 ? batchim : noBatchim);
}
