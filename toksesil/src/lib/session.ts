import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient, type Supabase } from "./supabase/server";

/** 학생 계정의 Auth 이메일. 실제로 메일을 보내지 않으며 학생에게 보이지 않는다. */
export const STUDENT_EMAIL_DOMAIN = "student.toksesil.app";
export const studentEmail = (id: string) => `${id}@${STUDENT_EMAIL_DOMAIN}`;

export interface StudentRow {
  id: string;
  class_id: string;
  nickname: string;
  character_name: string | null;
  character_intro: string | null;
}

export interface ClassRow {
  id: string;
  code: string;
  name: string;
  book_title: string | null;
  teacher_email: string;
  exchange_id: string | null;
}

export type Viewer =
  | { role: "none"; sb: Supabase }
  | { role: "teacher"; sb: Supabase; email: string; myClass: ClassRow | null }
  | { role: "student"; sb: Supabase; userId: string; student: StudentRow };

/** 요청당 한 번: 지금 로그인한 사람이 교사인지 학생인지 */
export const getViewer = cache(async (): Promise<Viewer> => {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { role: "none", sb };
  const email = String(claims.email ?? "").toLowerCase();

  if (email.endsWith(`@${STUDENT_EMAIL_DOMAIN}`)) {
    const { data: student } = await sb
      .from("students")
      .select("id, class_id, nickname, character_name, character_intro")
      .eq("id", claims.sub)
      .maybeSingle();
    return student ? { role: "student", sb, userId: claims.sub, student } : { role: "none", sb };
  }

  const { data: isTeacher } = await sb.rpc("is_teacher");
  if (isTeacher !== true) return { role: "none", sb };
  const { data: myClass } = await sb.from("classes").select("*").eq("teacher_email", email).maybeSingle();
  return { role: "teacher", sb, email, myClass: (myClass as ClassRow | null) ?? null };
});

export async function requireTeacher() {
  const v = await getViewer();
  if (v.role !== "teacher") redirect("/teacher/login");
  return v;
}

export async function requireStudent() {
  const v = await getViewer();
  if (v.role !== "student") redirect("/login");
  return v;
}

/** 표시용 인물 이름 */
export const characterLabel = (s: Pick<StudentRow, "character_name" | "nickname">) => s.character_name || "(인물 미정)";
