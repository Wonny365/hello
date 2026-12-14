import Link from "next/link";
import { ChatRoom } from "@/components/ChatRoom";
import type { ExchangeSettings } from "@/lib/rules";
import { characterLabel, requireStudent } from "@/lib/session";
import { supabaseEnv } from "@/lib/supabase/server";

export default async function TalkPage({ searchParams }: { searchParams: Promise<{ room?: string }> }) {
  const [{ sb, userId, student }, sp] = await Promise.all([requireStudent(), searchParams]);

  const { data: rooms } = await sb.from("rooms").select("id, student_a, student_b, exchange_id").order("created_at");
  if (!rooms?.length) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-4xl">🤝</p>
          <h1 className="mt-3 text-lg font-bold">아직 짝이 정해지지 않았어요</h1>
          <p className="mt-2 text-sm text-slate-600">선생님이 짝을 정해 주시면 여기에서 톡을 시작할 수 있어요. 그동안 내 인물 카드를 채워 볼까요?</p>
          <Link href="/card" className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white">내 인물 카드 쓰기</Link>
        </div>
      </div>
    );
  }
  const room = rooms.find((r) => r.id === sp.room) ?? rooms[0];
  const partnerIdOf = (r: (typeof rooms)[number]) => (r.student_a === userId ? r.student_b : r.student_a);

  const [{ data: partners }, { data: messages }, { data: reads }, { data: exchange }] = await Promise.all([
    sb.from("students").select("id, nickname, character_name, character_intro").in("id", rooms.map(partnerIdOf)),
    sb.from("messages").select("id, room_id, sender_id, body, created_at").eq("room_id", room.id).order("id", { ascending: false }).limit(300),
    sb.from("room_reads").select("student_id, last_read_at").eq("room_id", room.id),
    sb.from("exchanges").select("send_start, send_end, weekdays_only, talk_start, talk_end, paused").eq("id", room.exchange_id).maybeSingle(),
  ]);
  const partner = partners?.find((p) => p.id === partnerIdOf(room));
  const env = supabaseEnv()!;
  const settings = exchange as ExchangeSettings | null;

  return (
    <div className="flex h-full">
      <aside className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r border-slate-200 bg-white p-5">
        {rooms.length > 1 && (
          <div>
            <h2 className="mb-2 text-xs font-semibold text-slate-500">내 짝 {rooms.length}명</h2>
            <div className="flex flex-col gap-1">
              {rooms.map((r) => {
                const p = partners?.find((x) => x.id === partnerIdOf(r));
                return (
                  <Link key={r.id} href={`/talk?room=${r.id}`}
                    className={`rounded-lg px-3 py-2 text-sm ${r.id === room.id ? "bg-indigo-50 font-semibold text-indigo-700" : "hover:bg-slate-50"}`}>
                    {p ? characterLabel(p) : "짝"}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        <section className="rounded-2xl bg-indigo-50 p-4">
          <p className="text-xs font-semibold text-indigo-500">톡으로 만나는 짝의 인물</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{partner ? characterLabel(partner) : "?"}</p>
          <p className="mt-1 text-sm text-slate-600">{partner?.character_intro || "한 줄 소개가 아직 없어요."}</p>
        </section>
        <section className="rounded-2xl bg-amber-50 p-4">
          <p className="text-xs font-semibold text-amber-600">내가 맡은 인물</p>
          <p className="mt-1 text-lg font-bold">{characterLabel(student)}</p>
          <p className="mt-1 text-sm text-slate-600">{student.character_intro || ""}</p>
          <Link href="/card" className="mt-2 inline-block text-xs text-amber-700 underline">내 인물 카드 보기</Link>
        </section>
        <section className="space-y-1.5 rounded-2xl border border-slate-200 p-4 text-sm text-slate-600">
          <p className="font-semibold text-slate-800">톡 약속</p>
          <p>🎭 인물의 말투로 쓰기</p>
          <p>🤫 결말은 비밀</p>
          <p>☀️ 아침 톡 시간마다 짝의 톡에 답하기</p>
          <p>🙈 진짜 이름·학교·연락처는 &lsquo;가면 벗는 날&rsquo;까지 말하지 않기</p>
          <p className="pt-2 text-xs text-slate-500">👀 선생님은 모든 톡을 함께 볼 수 있어요. 불편한 톡은 말풍선 옆 &lsquo;알리기&rsquo;를 눌러 선생님께 알려요.</p>
        </section>
      </aside>
      <main className="min-w-0 flex-1">
        <ChatRoom
          key={room.id}
          supabase={{ url: env.url, key: env.key }}
          roomId={room.id}
          meId={userId}
          people={[
            { id: userId, name: characterLabel(student) },
            ...(partner ? [{ id: partner.id, name: characterLabel(partner) }] : []),
          ]}
          initialMessages={(messages ?? []).reverse()}
          initialReads={reads ?? []}
          settings={settings}
        />
      </main>
    </div>
  );
}
