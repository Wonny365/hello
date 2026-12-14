import { notFound } from "next/navigation";
import { BackLink } from "@/components/ui";
import { ChatRoom } from "@/components/ChatRoom";
import { requireTeacher } from "@/lib/session";
import { supabaseEnv } from "@/lib/supabase/server";

export default async function RoomView({ params }: { params: Promise<{ roomId: string }> }) {
  const [{ sb, myClass }, { roomId }] = await Promise.all([requireTeacher(), params]);
  const { data: room } = await sb.from("rooms").select("id, student_a, student_b").eq("id", roomId).maybeSingle();
  if (!room || !myClass) notFound();
  const [{ data: students }, { data: classes }, { data: messages }, { data: reads }] = await Promise.all([
    sb.from("students").select("id, class_id, nickname, character_name, character_intro").in("id", [room.student_a, room.student_b]),
    sb.from("classes").select("id, name"),
    sb.from("messages").select("id, room_id, sender_id, body, created_at").eq("room_id", roomId).order("id", { ascending: false }).limit(1000),
    sb.from("room_reads").select("student_id, last_read_at").eq("room_id", roomId),
  ]);
  // 왼쪽 = 짝 학급, 오른쪽 = 내 학급
  const people = (students ?? [])
    .sort((x) => (x.class_id === myClass.id ? 1 : -1))
    .map((s) => ({
      id: s.id,
      name: s.character_name || "인물 미정",
      sub: `${s.nickname} · ${classes?.find((c) => c.id === s.class_id)?.name ?? ""}`,
      intro: s.character_intro,
    }));
  const env = supabaseEnv()!;
  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col">
      <BackLink href="/teacher/monitor">← 대화 현황</BackLink>
      <div className="mb-2 flex items-center gap-4 text-sm">
        {people.map((p, i) => (
          <div key={p.id} className={`rounded-lg px-3 py-1.5 ${i === 0 ? "bg-white" : "bg-[#fee500]"}`}>
            <b>{p.name}</b> <span className="text-slate-500">{p.sub}</span>
            {p.intro && <span className="text-slate-500"> — {p.intro}</span>}
          </div>
        ))}
        <span className="ml-auto text-xs text-slate-400">열람 전용 · 새 톡은 실시간으로 보여요</span>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-200">
        <ChatRoom
          supabase={{ url: env.url, key: env.key }}
          roomId={roomId}
          meId={null}
          people={people}
          initialMessages={(messages ?? []).reverse()}
          initialReads={reads ?? []}
          settings={null}
        />
      </div>
    </div>
  );
}
