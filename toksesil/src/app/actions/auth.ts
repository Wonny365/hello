"use server";

import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/ActionForm";
import { createClient } from "@/lib/supabase/server";
import { studentEmail } from "@/lib/session";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** 학생 입장: 학급코드 + 닉네임 + 비밀번호 */
export async function studentLogin(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const code = str(fd, "code").toUpperCase();
  const nickname = str(fd, "nickname");
  const password = str(fd, "password");
  if (!code || !nickname || !password) return { error: "학급코드, 닉네임, 비밀번호를 모두 입력해 주세요." };

  const sb = await createClient();
  await sb.auth.signOut({ scope: "local" });
  const { data: id } = await sb.rpc("find_student", { p_code: code, p_nickname: nickname });
  const wrong: ActionResult = { error: "학급코드, 닉네임, 비밀번호 중에 맞지 않는 것이 있어요. 선생님께 받은 쪽지를 다시 확인해 보세요." };
  if (!id) return wrong;
  const { error } = await sb.auth.signInWithPassword({ email: studentEmail(id as string), password });
  if (error) return error.status === 429 ? { error: "잠시 뒤에 다시 시도해 주세요." } : wrong;
  redirect("/talk");
}

/** 교사 로그인: 이메일 + 비밀번호 (계정은 Supabase 대시보드에서 만든다) */
export async function teacherLogin(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: "이메일 또는 비밀번호가 맞지 않아요." };
  const { data: ok } = await sb.rpc("is_teacher");
  if (ok !== true) {
    await sb.auth.signOut();
    return { error: "톡서실 교사로 등록되지 않은 계정이에요. (teachers 테이블에 이메일을 추가해 주세요)" };
  }
  redirect("/teacher");
}

/** 교사 비밀번호 바꾸기 */
export async function changeTeacherPassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "비밀번호는 8자 이상으로 해 주세요." };
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  if (!data?.claims?.email) return { error: "다시 로그인해 주세요." };
  const { error } = await sb.auth.updateUser({ password });
  return error ? { error: error.message } : { ok: "비밀번호를 바꿨어요." };
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/");
}
