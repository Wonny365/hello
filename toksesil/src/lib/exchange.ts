import type { Supabase } from "./supabase/server";

/** 교사 화면용: 교류에 속한 두 학급, 학생, 톡방, 방별 톡 수·마지막 톡 시각 */
export async function loadExchange(sb: Supabase, myClassId: string) {
  const [{ data: classes }, { data: students }, { data: rooms }, { data: roomStats }] = await Promise.all([
    sb.from("classes").select("id, name, book_title, code").order("created_at"),
    sb.from("students").select("id, class_id, nickname, character_name, character_intro").order("nickname"),
    sb.from("rooms").select("id, student_a, student_b, created_at").order("created_at"),
    sb.rpc("room_stats"),
  ]);
  const mine = classes?.find((c) => c.id === myClassId) ?? null;
  const partner = classes?.find((c) => c.id !== myClassId) ?? null;
  const studentMap = new Map((students ?? []).map((s) => [s.id, s]));

  type Stat = { total: number; last_at: string; last_sender: string; per_sender: Record<string, number> };
  const stats = new Map<string, Stat>(((roomStats ?? []) as (Stat & { room_id: string })[]).map((r) => [r.room_id, r]));

  // 방의 왼쪽은 항상 내 학급 학생이 되도록 정렬
  const orientedRooms = (rooms ?? []).map((r) => {
    const aMine = studentMap.get(r.student_a)?.class_id === myClassId;
    return { id: r.id, a: aMine ? r.student_a : r.student_b, b: aMine ? r.student_b : r.student_a, stat: stats.get(r.id) };
  });

  return { mine, partner, students: students ?? [], studentMap, rooms: orientedRooms };
}
