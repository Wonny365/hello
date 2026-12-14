"use server";

import type { ActionResult } from "@/components/ActionForm";
import { checkMessage } from "@/lib/filter";
import { getViewer } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/server";

export interface MessageRow {
  id: number;
  room_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export type SendResult = { ok: true; message: MessageRow } | { ok: false; error: string; filtered?: boolean };

/**
 * 톡 보내기: (1) 내 톡방인지 확인 (2) 보내기 전 필터 (3) 서버 키로 저장.
 * 학생 권한으로는 messages에 직접 쓸 수 없어서 필터를 건너뛸 수 없다.
 * 사용 시간 확인은 DB 트리거가 한다.
 */
export async function sendMessage(roomId: string, text: string): Promise<SendResult> {
  const v = await getViewer();
  if (v.role !== "student") return { ok: false, error: "다시 로그인해 주세요." };
  const body = text.trim();
  if (!body) return { ok: false, error: "내용을 입력해 주세요." };
  if (body.length > 500) return { ok: false, error: "톡은 500자까지 쓸 수 있어요." };

  const { data: room } = await v.sb.from("rooms").select("id, exchange_id").eq("id", roomId).maybeSingle();
  if (!room) return { ok: false, error: "이 톡방에 들어갈 수 없어요." };
  const { data: ex } = await v.sb.from("exchanges").select("banned_words").eq("id", room.exchange_id).maybeSingle();

  const admin = createAdminClient();
  const check = checkMessage(body, ex?.banned_words ?? []);
  if (!check.ok) {
    await admin.from("filter_events").insert({ student_id: v.userId, room_id: roomId, category: check.category });
    return { ok: false, error: check.message, filtered: true };
  }

  const { data, error } = await admin
    .from("messages")
    .insert({ room_id: roomId, sender_id: v.userId, body })
    .select("id, room_id, sender_id, body, created_at")
    .single();
  if (error) return { ok: false, error: error.hint === "send_blocked" ? error.message : `보내지 못했어요: ${error.message}` };
  return { ok: true, message: data };
}

/** 선생님께 알리기 */
export async function reportMessage(messageId: number, note: string): Promise<ActionResult> {
  const v = await getViewer();
  if (v.role !== "student") return { error: "다시 로그인해 주세요." };
  const { error } = await v.sb.from("reports").insert({ message_id: messageId, reporter_id: v.userId, note: note.slice(0, 200) || null });
  if (error && error.code !== "23505") return { error: "알리지 못했어요. 선생님께 직접 말해 주세요." };
  return { ok: "선생님께 알렸어요. 알려 줘서 고마워요." };
}

/** 내 인물 카드 저장 */
export async function saveCard(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const v = await getViewer();
  if (v.role !== "student") return { error: "다시 로그인해 주세요." };
  const f = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 500) || null;
  const { error } = await v.sb.from("character_cards").upsert({
    student_id: v.userId,
    personality: f("personality"),
    speech: f("speech"),
    situation: f("situation"),
    pages: f("pages")?.slice(0, 200) ?? null,
    updated_at: new Date().toISOString(),
  });
  return error ? { error: `저장하지 못했어요: ${error.message}` } : { ok: "카드를 저장했어요." };
}
