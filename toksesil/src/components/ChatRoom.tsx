"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { reportMessage, sendMessage, type MessageRow } from "@/app/actions/talk";
import { sendBlockReason, type ExchangeSettings } from "@/lib/rules";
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
}

const timeFmt = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "long" });

export function ChatRoom({ supabase, roomId, meId, people, initialMessages, initialReads, settings }: Props) {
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
      <div ref={listRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto bg-[#b2c7da] px-6 py-4">
        {messages.length === 0 && (
          <p className="mt-10 text-center text-sm text-slate-700">
            {readonly ? "아직 주고받은 톡이 없어요." : "아직 톡이 없어요. 내 인물이 되어 첫 소개 톡을 보내 볼까요?"}
          </p>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const day = dayFmt.format(new Date(m.created_at));
          const newDay = !prev || dayFmt.format(new Date(prev.created_at)) !== day;
          const mine = m.sender_id === meId;
          const who = byId.get(m.sender_id);
          const showName = !mine && (newDay || prev?.sender_id !== m.sender_id);
          const left = readonly ? m.sender_id === people[0]?.id : !mine;
          const unread = mine && (!partnerRead || Date.parse(partnerRead) < Date.parse(m.created_at));
          return (
            <div key={m.id}>
              {newDay && (
                <div className="my-3 text-center">
                  <span className="rounded-full bg-black/15 px-3 py-1 text-xs text-white">{day}</span>
                </div>
              )}
              <div className={`flex ${left ? "justify-start" : "justify-end"}`}>
                <div className={`flex max-w-[70%] flex-col ${left ? "items-start" : "items-end"}`}>
                  {(showName || readonly) && !mine && (
                    <span className="mb-0.5 ml-1 text-xs text-slate-700">
                      {who?.name ?? "알 수 없음"}
                      {who?.sub && <span className="text-slate-500"> · {who.sub}</span>}
                    </span>
                  )}
                  <div className={`group flex items-end gap-1 ${left ? "" : "flex-row-reverse"}`}>
                    <p
                      className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[15px] leading-relaxed shadow-sm ${
                        left ? "rounded-tl-sm bg-white" : "rounded-tr-sm bg-[#fee500]"
                      }`}
                    >
                      {m.body}
                    </p>
                    <span className={`flex shrink-0 flex-col text-[11px] leading-tight text-slate-600 ${left ? "items-start" : "items-end"}`}>
                      {unread && <span className="font-bold text-amber-500">1</span>}
                      {!readonly && !mine && (
                        <button
                          onClick={() => report(m)}
                          className="text-slate-400 hover:text-red-600 hover:underline"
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
        <div className="border-t border-slate-200 bg-white p-3">
          {blocked ? (
            <p className="rounded-lg bg-slate-100 px-3 py-3 text-center text-sm text-slate-600">🔒 {blocked} 지금은 읽기만 할 수 있어요.</p>
          ) : (
            <>
              {error && (
                <p role="alert" className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  💭 {error}
                </p>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={onKeyDown}
                  rows={2}
                  maxLength={500}
                  placeholder="내 인물의 말투로 톡을 써 보세요. (Enter 보내기 · Shift+Enter 줄바꿈)"
                  className="min-h-[3.5rem] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-[15px] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                  autoFocus
                />
                <button
                  onClick={send}
                  disabled={sending || !text.trim()}
                  className="h-14 shrink-0 rounded-xl bg-[#fee500] px-5 font-bold text-slate-900 hover:brightness-95 disabled:opacity-40"
                >
                  {sending ? "…" : "보내기"}
                </button>
              </div>
              <p className="mt-1 text-right text-xs text-slate-400">{text.length}/500</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
