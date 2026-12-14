"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { reportMessage, sendMessage, type MessageRow } from "@/app/actions/talk";
import { hhmm, sendBlockReason, type ExchangeSettings } from "@/lib/rules";
import { browserClient } from "@/lib/supabase/browser";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";

export interface Person {
  id: string;
  name: string; // 인물 이름
  sub?: string; // 교사 화면: 닉네임·학급
}

interface Props {
  supabase: { url: string; key: string };
  roomId: string;
  meId: string | null; // 교사가 열람할 때는 null
  people: Person[];
  initialMessages: MessageRow[];
  initialReads: { student_id: string; last_read_at: string }[];
  settings: ExchangeSettings | null;
  title?: string;
}

const timeFmt = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "long" });

export function ChatRoom({ supabase, roomId, meId, people, initialMessages, initialReads, settings, title }: Props) {
  const sb = useMemo(() => browserClient(supabase.url, supabase.key), [supabase.url, supabase.key]);
  const [messages, setMessages] = useState<MessageRow[]>(initialMessages);
  const [reads, setReads] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialReads.map((r) => [r.student_id, r.last_read_at])),
  );
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [live, setLive] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const readonly = meId === null;
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const partnerId = meId ? people.find((p) => p.id !== meId)?.id : undefined;

  const addMessages = useCallback((rows: MessageRow[]) => {
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = rows.filter((r) => !seen.has(r.id));
      return fresh.length ? [...prev, ...fresh].sort((a, b) => a.id - b.id) : prev;
    });
  }, []);

  // 놓친 톡·읽음 따라잡기 (구독 직후, 연결이 끊겼을 때)
  const lastIdRef = useRef(0);
  useEffect(() => {
    lastIdRef.current = messages.at(-1)?.id ?? 0;
  }, [messages]);
  const catchUp = useCallback(async () => {
    const [{ data }, { data: r }] = await Promise.all([
      sb.from("messages").select("id, room_id, sender_id, body, created_at").eq("room_id", roomId).gt("id", lastIdRef.current).order("id"),
      sb.from("room_reads").select("student_id, last_read_at").eq("room_id", roomId),
    ]);
    if (data) addMessages(data as MessageRow[]);
    if (r) setReads((prev) => ({ ...prev, ...Object.fromEntries(r.map((x: { student_id: string; last_read_at: string }) => [x.student_id, x.last_read_at])) }));
  }, [sb, roomId, addMessages]);

  // 실시간 수신. 로그인 토큰을 먼저 넣고 구독해야 RLS를 통과한 이벤트를 받는다.
  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof sb.channel> | null = null;
    (async () => {
      const { data } = await sb.auth.getSession();
      if (data.session) await sb.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = sb
        .channel(`room:${roomId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` }, (p: RealtimePostgresChangesPayload<MessageRow>) =>
          addMessages([p.new as MessageRow]),
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "room_reads", filter: `room_id=eq.${roomId}` }, (p: RealtimePostgresChangesPayload<{ student_id: string; last_read_at: string }>) => {
          const r = p.new as { student_id?: string; last_read_at?: string };
          if (r.student_id && r.last_read_at) setReads((prev) => ({ ...prev, [r.student_id!]: r.last_read_at! }));
        })
        .subscribe((status: string) => {
          const ok = status === "SUBSCRIBED";
          setLive(ok);
          if (ok) catchUp();
        });
    })();
    return () => {
      cancelled = true;
      if (channel) sb.removeChannel(channel);
    };
  }, [sb, roomId, addMessages, catchUp]);

  // 실시간 연결이 끊긴 동안에는 15초마다 새 톡을 가져온다
  useEffect(() => {
    if (live) return;
    const timer = setInterval(catchUp, 15000);
    return () => clearInterval(timer);
  }, [live, catchUp]);

  // 사용 시간 안내는 30초마다 다시 계산
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const blocked = readonly ? null : sendBlockReason(settings, now);

  // 새 톡이 오면 맨 아래로
  useLayoutEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  // 읽음 표시: 화면을 보고 있을 때 짝의 새 톡을 읽음으로
  const lastPartnerAt = useMemo(() => [...messages].reverse().find((m) => m.sender_id !== meId)?.created_at, [messages, meId]);
  useEffect(() => {
    if (!meId || !lastPartnerAt) return;
    const markRead = () => {
      if (document.visibilityState !== "visible") return;
      const mine = reads[meId];
      if (mine && Date.parse(mine) >= Date.parse(lastPartnerAt)) return;
      // 기기 시계가 틀려도 되도록, 읽은 시각 대신 "읽은 마지막 톡의 서버 시각"을 남긴다
      const at = lastPartnerAt;
      setReads((prev) => ({ ...prev, [meId]: at }));
      sb.from("room_reads").upsert({ room_id: roomId, student_id: meId, last_read_at: at }).then();
    };
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [sb, roomId, meId, lastPartnerAt, reads]);

  async function send() {
    const body = text.trim();
    if (!body || sending || blocked) return;
    setSending(true);
    setError(null);
    const r = await sendMessage(roomId, body);
    setSending(false);
    if (r.ok) {
      addMessages([r.message]);
      setText("");
    } else {
      setError(r.error);
    }
    inputRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // 한글 조합 중 Enter는 글자 확정이므로 보내지 않는다
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  async function report(m: MessageRow) {
    const note = window.prompt("어떤 점이 불편했는지 적어 주세요. (안 적어도 괜찮아요)\n이 톡을 선생님께 알릴까요?", "");
    if (note === null) return;
    const r = await reportMessage(m.id, note);
    window.alert(r?.error ?? r?.ok ?? "");
  }

  const partnerRead = partnerId ? reads[partnerId] : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {title && (
        <div className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-6 py-3">
          <h1 className="font-display text-2xl">{title}</h1>
          {blocked ? (
            <span className="rounded-full bg-paper-deep px-3 py-1 text-sm font-semibold text-ink-soft">지금은 읽기만 할 수 있어요</span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-full bg-mint-tint px-3 py-1 text-sm font-semibold text-mint">
              <span className="h-2 w-2 rounded-full bg-mint" aria-hidden />
              지금 톡할 수 있어요{settings ? ` · ${hhmm(settings.send_end)}까지` : ""}
            </span>
          )}
          {!live && <span className="ml-auto text-xs text-ink-faint">연결을 다시 잇는 중이에요. 새 톡은 잠시 뒤에 보여요.</span>}
        </div>
      )}

      <div ref={listRef} className="notebook min-h-0 flex-1 space-y-1.5 overflow-y-auto px-8 py-5" aria-live="polite">
        {messages.length === 0 &&
          (readonly ? (
            <p className="mt-16 text-center text-ink-soft">아직 주고받은 톡이 없어요.</p>
          ) : (
            <div className="mx-auto mt-10 max-w-md rounded-3xl border border-line bg-white p-7">
              <h2 className="font-display text-2xl">첫 톡은 이렇게 시작해 봐요</h2>
              <ol className="mt-4 space-y-3">
                {[
                  ["인사하기", "인물의 말투로 반갑게 인사해요."],
                  ["내 인물 소개하기", "어떤 처지에 있는지 한두 문장으로 알려 줘요."],
                  ["궁금한 것 하나 묻기", "짝의 인물에 대해 알고 싶은 걸 물어봐요."],
                ].map(([t, d], i) => (
                  <li key={t} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-marker font-display">{i + 1}</span>
                    <span><b>{t}</b><span className="block text-sm text-ink-soft">{d}</span></span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const day = dayFmt.format(new Date(m.created_at));
          const newDay = !prev || dayFmt.format(new Date(prev.created_at)) !== day;
          const mine = m.sender_id === meId;
          const who = byId.get(m.sender_id);
          const firstOfRun = newDay || prev?.sender_id !== m.sender_id;
          const left = readonly ? m.sender_id === people[0]?.id : !mine;
          const showName = left && firstOfRun;
          const unread = mine && (!partnerRead || Date.parse(partnerRead) < Date.parse(m.created_at));
          return (
            <div key={m.id} className={firstOfRun && !newDay ? "pt-2" : ""}>
              {newDay && (
                <div className="my-4 flex justify-center">
                  <span className="rounded-full bg-white/80 px-3.5 py-1 text-xs font-semibold text-ink-soft">{day}</span>
                </div>
              )}
              <div className={`bubble-in flex ${left ? "justify-start" : "justify-end"}`}>
                <div className={`flex max-w-[68%] flex-col ${left ? "items-start" : "items-end"}`}>
                  {showName && (
                    <span className="mb-1 ml-1 font-display text-base text-ink">
                      {who?.name ?? "알 수 없음"}
                      {who?.sub && <span className="ml-1.5 font-sans text-xs text-ink-soft">{who.sub}</span>}
                    </span>
                  )}
                  {readonly && !left && firstOfRun && (
                    <span className="mb-1 mr-1 font-display text-base text-ink">
                      {who?.name}
                      {who?.sub && <span className="ml-1.5 font-sans text-xs text-ink-soft">{who.sub}</span>}
                    </span>
                  )}
                  <div className={`flex items-end gap-1.5 ${left ? "" : "flex-row-reverse"}`}>
                    <p
                      className={`whitespace-pre-wrap break-words px-4 py-2.5 text-[16px] leading-relaxed ${
                        left ? "rounded-2xl rounded-tl-md bg-white" : "rounded-2xl rounded-tr-md bg-marker"
                      }`}
                    >
                      {m.body}
                    </p>
                    <span className={`flex shrink-0 flex-col gap-0.5 text-[11px] leading-tight text-ink-soft ${left ? "items-start" : "items-end"}`}>
                      {unread && <span className="font-bold text-pencil" title="짝이 아직 읽지 않았어요">1</span>}
                      {!readonly && !mine && (
                        <button
                          onClick={() => report(m)}
                          className="rounded px-1 text-ink-faint hover:bg-alert-tint hover:text-alert"
                          title="이 톡을 선생님께 알리기"
                          aria-label="이 톡을 선생님께 알리기"
                        >
                          알리기
                        </button>
                      )}
                      {timeFmt.format(new Date(m.created_at))}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!readonly && (
        <div className="shrink-0 border-t border-line bg-white px-6 py-4">
          {blocked ? (
            <p className="rounded-2xl bg-paper px-4 py-4 text-center text-ink-soft">
              🔒 {blocked}
            </p>
          ) : (
            <>
              {error && (
                <p role="alert" className="mb-3 rounded-2xl bg-marker-tint px-4 py-2.5 text-sm leading-relaxed text-ink">
                  💭 {error}
                </p>
              )}
              <div className="flex items-end gap-3">
                <label className="sr-only" htmlFor="talk-input">톡 쓰기</label>
                <textarea
                  id="talk-input"
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={onKeyDown}
                  rows={2}
                  maxLength={500}
                  placeholder={`${people.find((p) => p.id === meId)?.name ?? "내 인물"}의 말투로 써 보세요`}
                  className="min-h-[3.75rem] flex-1 resize-none rounded-2xl border border-line bg-paper px-4 py-3 text-[16px] placeholder:text-ink-faint focus:border-pencil focus:bg-white focus:outline-none focus:ring-4 focus:ring-pencil/15"
                  autoFocus
                />
                <button
                  onClick={send}
                  disabled={sending || !text.trim()}
                  className="h-[3.75rem] shrink-0 rounded-2xl bg-marker px-7 text-lg font-bold text-ink hover:brightness-95 disabled:opacity-40"
                >
                  {sending ? "보내는 중" : "보내기"}
                </button>
              </div>
              <p className="mt-1.5 flex justify-between text-xs text-ink-faint">
                <span>Enter 보내기 · Shift+Enter 줄바꿈</span>
                <span>{text.length}/500</span>
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
