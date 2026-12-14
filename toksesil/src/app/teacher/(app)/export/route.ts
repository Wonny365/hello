import { csvCell } from "@/lib/rules";
import { getViewer } from "@/lib/session";

/** 연구 분석용 대화 CSV (엑셀에서 한글이 깨지지 않도록 BOM을 붙인다) */
export async function GET() {
  const v = await getViewer();
  if (v.role !== "teacher" || !v.myClass) return new Response("교사 계정으로 로그인해 주세요.", { status: 401 });
  const sb = v.sb;
  const [{ data: classes }, { data: students }, { data: rooms }] = await Promise.all([
    sb.from("classes").select("id, name, book_title"),
    sb.from("students").select("id, class_id, nickname, character_name"),
    sb.from("rooms").select("id, student_a, student_b"),
  ]);
  const cls = new Map((classes ?? []).map((c) => [c.id, c]));
  const stu = new Map((students ?? []).map((s) => [s.id, s]));
  const pairNo = new Map((rooms ?? []).map((r, i) => [r.id, i + 1]));

  // 1000행씩 나눠 가져온다
  const messages: { id: number; room_id: string; sender_id: string; body: string; question_type: string | null; evidence_type: string | null; evidence_page: string | null; created_at: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from("messages")
      .select("id, room_id, sender_id, body, question_type, evidence_type, evidence_page, created_at")
      .order("id")
      .range(from, from + 999);
    if (error) return new Response(error.message, { status: 500 });
    messages.push(...data);
    if (data.length < 1000) break;
  }

  const fmt = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "medium" });
  const header = ["톡ID", "짝번호", "보낸시각(KST)", "학급", "책", "닉네임", "인물", "글자수", "질문유형", "근거유형", "근거쪽수", "내용"];
  const lines = [header.join(",")];
  for (const m of messages) {
    const s = stu.get(m.sender_id);
    const c = s ? cls.get(s.class_id) : undefined;
    lines.push(
      [m.id, pairNo.get(m.room_id) ?? "", fmt.format(new Date(m.created_at)), c?.name, c?.book_title, s?.nickname, s?.character_name, m.body.length,
        m.question_type, m.evidence_type, m.evidence_page, m.body].map(csvCell).join(","),
    );
  }
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="toksesil-messages-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
