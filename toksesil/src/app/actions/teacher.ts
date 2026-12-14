"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/ActionForm";
import { parseBannedWords } from "@/lib/filter";
import { autoPair, parseNicknames, tempPassword } from "@/lib/rules";
import { getViewer, studentEmail } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/server";

// 모든 교사 액션은 먼저 교사인지 확인한다. DB의 RLS가 한 번 더 막는다.
async function teacher() {
  const v = await getViewer();
  return v.role === "teacher" ? v : null;
}
const NOT_TEACHER: ActionResult = { error: "교사 계정으로 로그인해 주세요." };
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const done = (ok?: string): ActionResult => {
  revalidatePath("/teacher", "layout");
  return ok ? { ok } : undefined;
};

// ---------- 학급 ----------

export async function createClass(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  if (t.myClass) return { error: "이미 학급이 있어요." };
  const name = str(fd, "name");
  if (!name) return { error: "학급 이름을 입력해 주세요." };
  const { error } = await t.sb.from("classes").insert({ name, book_title: str(fd, "book_title") || null, teacher_email: t.email });
  if (error) return { error: `학급을 만들지 못했어요: ${error.message}` };
  return done("학급을 만들었어요.");
}

export async function updateClass(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const t = await teacher();
  if (!t?.myClass) return NOT_TEACHER;
  const name = str(fd, "name");
  if (!name) return { error: "학급 이름을 입력해 주세요." };
  const { error } = await t.sb.from("classes").update({ name, book_title: str(fd, "book_title") || null }).eq("id", t.myClass.id);
  if (error) return { error: error.message };
  return done("저장했어요.");
}

export async function linkClass(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  const { error } = await t.sb.rpc("link_class", { p_partner_code: str(fd, "code") });
  if (error) return { error: error.message };
  return done("짝 학급과 연결했어요.");
}

export async function unlinkClass(): Promise<ActionResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  const { error } = await t.sb.rpc("unlink_class");
  if (error) return { error: error.message };
  return done("연결을 해제했어요.");
}

// ---------- 학생 계정 ----------

export interface Credential {
  nickname: string;
  password: string;
}
export type IssueResult = { error?: string; ok?: string; credentials?: Credential[] } | undefined;

/** 닉네임 목록으로 학생 계정을 일괄 발급한다. 비밀번호는 저장하지 않고 이 화면에서 한 번만 보여 준다. */
export async function issueStudents(_: IssueResult, fd: FormData): Promise<IssueResult> {
  const t = await teacher();
  if (!t?.myClass) return NOT_TEACHER;
  const nicknames = parseNicknames(str(fd, "nicknames"));
  if (nicknames.length === 0) return { error: "닉네임을 한 줄에 하나씩 입력해 주세요." };
  if (nicknames.length > 40) return { error: "한 번에 40명까지 발급할 수 있어요." };
  const tooLong = nicknames.find((n) => n.length > 20);
  if (tooLong) return { error: `닉네임은 20자 이하로 해 주세요: ${tooLong}` };

  const { data: existing } = await t.sb.from("students").select("nickname").eq("class_id", t.myClass.id);
  const taken = new Set((existing ?? []).map((s) => s.nickname));
  const dup = nicknames.filter((n) => taken.has(n));
  if (dup.length) return { error: `이미 있는 닉네임이에요: ${dup.join(", ")}` };

  const admin = createAdminClient();
  const credentials: Credential[] = [];
  for (const nickname of nicknames) {
    const id = crypto.randomUUID();
    const password = tempPassword();
    const { error: authError } = await admin.auth.admin.createUser({
      id,
      email: studentEmail(id),
      password,
      email_confirm: true,
      app_metadata: { role: "student" },
    });
    if (authError) return { error: `${nickname} 계정을 만들지 못했어요: ${authError.message}`, credentials };
    const { error } = await admin.from("students").insert({ id, class_id: t.myClass.id, nickname });
    if (error) {
      await admin.auth.admin.deleteUser(id);
      return { error: `${nickname} 계정을 만들지 못했어요: ${error.message}`, credentials };
    }
    credentials.push({ nickname, password });
  }
  revalidatePath("/teacher", "layout");
  return { ok: `${credentials.length}명의 계정을 만들었어요. 이 화면을 닫으면 비밀번호를 다시 볼 수 없으니 지금 인쇄해 두세요.`, credentials };
}

/** 내 학급 학생인지 확인 */
async function myStudent(t: NonNullable<Awaited<ReturnType<typeof teacher>>>, id: string) {
  if (!t.myClass) return null;
  const { data } = await t.sb.from("students").select("id, nickname").eq("id", id).eq("class_id", t.myClass.id).maybeSingle();
  return data;
}

export async function resetStudentPassword(id: string): Promise<IssueResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  const s = await myStudent(t, id);
  if (!s) return { error: "내 학급 학생만 바꿀 수 있어요." };
  const password = tempPassword();
  const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
  if (error) return { error: error.message };
  return { ok: `${s.nickname}의 새 비밀번호: ${password}`, credentials: [{ nickname: s.nickname, password }] };
}

export async function deleteStudent(id: string): Promise<ActionResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  const s = await myStudent(t, id);
  if (!s) return { error: "내 학급 학생만 지울 수 있어요." };
  const { error } = await createAdminClient().auth.admin.deleteUser(id); // students·짝·톡이 함께 지워진다
  if (error) return { error: error.message };
  return done(`${s.nickname} 계정을 지웠어요.`);
}

export async function updateCharacter(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  const { error, count } = await t.sb
    .from("students")
    .update({ character_name: str(fd, "character_name") || null, character_intro: str(fd, "character_intro") || null }, { count: "exact" })
    .eq("id", id);
  if (error) return { error: error.message };
  if (!count) return { error: "내 학급 학생의 인물만 정할 수 있어요." };
  return done("저장");
}

// ---------- 짝 배정 ----------

export async function createPair(a: string, b: string): Promise<ActionResult> {
  const t = await teacher();
  if (!t?.myClass?.exchange_id) return { error: "먼저 짝 학급과 연결해 주세요." };
  const { error } = await t.sb.from("rooms").insert({ exchange_id: t.myClass.exchange_id, student_a: a, student_b: b });
  if (error) return { error: error.code === "23505" ? "이미 짝이에요." : error.message };
  return done();
}

export async function deletePair(roomId: string): Promise<ActionResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  const { error } = await t.sb.from("rooms").delete().eq("id", roomId);
  if (error) return { error: error.message };
  return done();
}

export async function autoPairAll(): Promise<ActionResult> {
  const t = await teacher();
  if (!t?.myClass?.exchange_id) return { error: "먼저 짝 학급과 연결해 주세요." };
  const { data: classes } = await t.sb.from("classes").select("id").eq("exchange_id", t.myClass.exchange_id).order("created_at");
  const { data: students } = await t.sb.from("students").select("id, class_id").order("nickname");
  const { data: rooms } = await t.sb.from("rooms").select("student_a, student_b");
  if (!classes || classes.length < 2 || !students) return { error: "두 학급의 명단을 불러오지 못했어요." };
  const [ca, cb] = classes;
  const byClass = (cid: string) => students.filter((s) => s.class_id === cid);
  const pairs = autoPair(byClass(ca.id), byClass(cb.id), rooms ?? []);
  if (pairs.length === 0) return { ok: "새로 짝 지을 학생이 없어요." };
  const { error } = await t.sb
    .from("rooms")
    .insert(pairs.map(([a, b]) => ({ exchange_id: t.myClass!.exchange_id, student_a: a, student_b: b })));
  if (error) return { error: error.message };
  return done(`${pairs.length}쌍을 지었어요.`);
}

// ---------- 단계·사용 시간 설정 ----------

export async function updateSettings(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const t = await teacher();
  if (!t?.myClass?.exchange_id) return { error: "먼저 짝 학급과 연결해 주세요." };
  const start = str(fd, "send_start");
  const end = str(fd, "send_end");
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || start >= end) {
    return { error: "사용 시간을 확인해 주세요. 시작이 끝보다 빨라야 해요." };
  }
  const { error } = await t.sb
    .from("exchanges")
    .update({
      send_start: start,
      send_end: end,
      weekdays_only: fd.get("weekdays_only") === "on",
      paused: fd.get("paused") === "on",
      talk_start: str(fd, "talk_start") || null,
      talk_end: str(fd, "talk_end") || null,
      banned_words: parseBannedWords(str(fd, "banned_words")),
      updated_at: new Date().toISOString(),
    })
    .eq("id", t.myClass.exchange_id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "저장했어요. 짝 학급 선생님 화면에도 같은 설정이 적용돼요." };
}

export async function resolveReport(id: number): Promise<ActionResult> {
  const t = await teacher();
  if (!t) return NOT_TEACHER;
  const { error } = await t.sb.from("reports").update({ resolved_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  return done();
}
