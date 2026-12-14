import Link from "next/link";
import { ChatRoom } from "@/components/ChatRoom";
import { NameTag } from "@/components/NameTag";
import { btn } from "@/components/ui";
import { withJosa, type ExchangeSettings } from "@/lib/rules";
import { characterLabel, requireStudent } from "@/lib/session";
import { supabaseEnv } from "@/lib/supabase/server";

const PROMISES = [
  ["🎭", "인물의 말투로 써요"],
  ["🤫", "책의 결말은 비밀이에요"],
  ["☀️", "아침 톡 시간마다 짝의 톡에 답해요"],
  ["🙈", "진짜 이름·학교·연락처는 ‘가면 벗는 날’까지 말하지 않아요"],
];

export default async function TalkPage({ searchParams }: { searchParams: Promise<{ room?: string }> }) {
  const [{ sb, userId, student }, sp] = await Promise.all([requireStudent(), searchParams]);

  const { data: rooms } = await sb.from("rooms").select("id, student_a, student_b, exchange_id").order("created_at");
  if (!rooms?.length) {
    return (
      <div className="notebook flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-3xl border border-line bg-white p-8 text-center">
          <h1 className="font-display text-3xl">아직 짝이 정해지지 않았어요</h1>
          <p className="mt-3 leading-relaxed text-ink-soft">선생님이 짝을 정해 주시면 여기서 톡을 시작해요. 기다리는 동안 내가 맡은 인물을 정리해 볼까요?</p>
          <Link href="/card" className={`${btn.primary} mt-6`}>내 인물 카드 쓰기</Link>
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
  const partnerName = partner ? characterLabel(partner) : "짝";
  const env = supabaseEnv()!;

  return (
    <div className="flex h-full">
      <aside className="flex w-[22rem] shrink-0 flex-col gap-5 overflow-y-auto border-r border-line bg-white px-5 py-6">
        {rooms.length > 1 && (
          <nav aria-label="내 짝">
            <p className="mb-2 text-sm font-semibold text-ink-soft">내 짝이 {rooms.length}명이에요</p>
            <div className="flex flex-wrap gap-1.5">
              {rooms.map((r) => {
                const p = partners?.find((x) => x.id === partnerIdOf(r));
                const on = r.id === room.id;
                return (
                  <Link key={r.id} href={`/talk?room=${r.id}`} aria-current={on ? "page" : undefined}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${on ? "bg-pencil text-white" : "bg-paper text-ink-soft hover:text-ink"}`}>
                    {p ? characterLabel(p) : "짝"}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
        <NameTag caption="톡으로 만나는 짝의 인물" name={partnerName} intro={partner?.character_intro || "한 줄 소개가 아직 없어요."} size="lg" />
        <NameTag caption="내가 맡은 인물" name={characterLabel(student)} intro={student.character_intro} tone="marker" size="sm" />
        <Link href="/card" className="-mt-2 text-sm font-semibold text-pencil hover:underline">내 인물 카드 열기</Link>

        <section aria-labelledby="promise" className="mt-auto rounded-2xl bg-paper p-4">
          <h2 id="promise" className="font-display text-xl">톡 약속</h2>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed">
            {PROMISES.map(([icon, text]) => (
              <li key={text} className="flex gap-2"><span aria-hidden>{icon}</span><span>{text}</span></li>
            ))}
          </ul>
          <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink-soft">
            선생님도 모든 톡을 함께 봐요. 불편한 톡을 받으면 말풍선 옆 <b className="text-ink">알리기</b>를 눌러요.
          </p>
        </section>
      </aside>
      <main className="min-w-0 flex-1">
        <ChatRoom
          key={room.id}
          supabase={{ url: env.url, key: env.key }}
          roomId={room.id}
          meId={userId}
          title={`${withJosa(partnerName, "과", "와")} 톡하는 중`}
          people={[
            { id: userId, name: characterLabel(student) },
            ...(partner ? [{ id: partner.id, name: partnerName }] : []),
          ]}
          initialMessages={(messages ?? []).reverse()}
          initialReads={reads ?? []}
          settings={exchange as ExchangeSettings | null}
        />
      </main>
    </div>
  );
}
