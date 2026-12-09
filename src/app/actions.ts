"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/ActionForm";
import { audit, getSession, VIEWER_COOKIE, viewerCodeHash } from "@/lib/auth";
import { displayName, loadClub } from "@/lib/data";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/supabase/server";
import { addMonths, formatMonth, monthIndex, todayKST, validateDormancy } from "@/lib/rules";

// 모든 쓰기 액션은 먼저 관리자인지 확인한다. DB의 RLS가 한 번 더 막는다(PRD §3 권한 원칙).
async function admin() {
  const s = await getSession();
  return s.isAdmin && s.email ? { ...s, email: s.email } : null;
}
const NOT_ADMIN: ActionResult = { error: "관리자만 할 수 있습니다." };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => str(fd, k) || null;
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

function done(path?: string): never {
  revalidatePath("/", "layout");
  redirect(path ?? "/");
}

// ---------- 회원 ----------

function memberFields(fd: FormData) {
  return {
    name: str(fd, "name"),
    nickname: opt(fd, "nickname"),
    joined_at: str(fd, "joined_at"),
    phone: opt(fd, "phone"),
    memo: opt(fd, "memo"),
  };
}

export async function createMember(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const f = memberFields(fd);
  if (!f.name) return { error: "이름을 입력해 주세요." };
  if (!isDate(f.joined_at)) return { error: "가입일을 입력해 주세요." };
  const { data, error } = await s.sb
    .from("members")
    .insert({ name: f.name, nickname: f.nickname, joined_at: f.joined_at })
    .select("id")
    .single();
  if (error) return { error: `등록하지 못했습니다: ${error.message}` };
  if (f.phone || f.memo) await s.sb.from("member_private").insert({ member_id: data.id, phone: f.phone, memo: f.memo });
  await audit(s.sb, s.email, "member.create", `회원 등록: ${f.name}`, data.id);
  done(`/members/${data.id}`);
}

export async function updateMember(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const f = memberFields(fd);
  if (!f.name) return { error: "이름을 입력해 주세요." };
  if (!isDate(f.joined_at)) return { error: "가입일을 입력해 주세요." };
  const { error } = await s.sb
    .from("members")
    .update({ name: f.name, nickname: f.nickname, joined_at: f.joined_at, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: `수정하지 못했습니다: ${error.message}` };
  await s.sb.from("member_private").upsert({ member_id: id, phone: f.phone, memo: f.memo });
  await audit(s.sb, s.email, "member.update", `회원 수정: ${f.name}`, id);
  done(`/members/${id}`);
}

/** 탈퇴 = 삭제. 출석·주의·휴면·강퇴 기록과 관련 변경 이력까지 모두 지운다 (PRD §4.5) */
export async function deleteMember(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const { data: m } = await s.sb.from("members").select("name").eq("id", id).single();
  if (!m) return { error: "회원을 찾을 수 없습니다." };
  if (str(fd, "confirm_name") !== m.name) return { error: "회원 이름이 일치하지 않습니다." };
  const { error } = await s.sb.from("members").delete().eq("id", id);
  if (error) return { error: `삭제하지 못했습니다: ${error.message}` };
  await audit(s.sb, s.email, "member.delete", "회원 1명 삭제");
  done("/members");
}

// ---------- 정모 ----------

function meetingFields(fd: FormData) {
  return {
    date: str(fd, "date"),
    start_time: opt(fd, "start_time"),
    location: opt(fd, "location"),
    title: str(fd, "title") || "정모",
    memo: opt(fd, "memo"),
  };
}

export async function createMeeting(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const f = meetingFields(fd);
  if (!isDate(f.date)) return { error: "날짜를 입력해 주세요." };
  const { data, error } = await s.sb.from("meetings").insert(f).select("id").single();
  if (error) return { error: `등록하지 못했습니다: ${error.message}` };
  await audit(s.sb, s.email, "meeting.create", `정모 등록: ${f.date} ${f.title}`);
  done(`/meetings/${data.id}`);
}

export async function updateMeeting(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const f = meetingFields(fd);
  if (!isDate(f.date)) return { error: "날짜를 입력해 주세요." };
  const { error } = await s.sb.from("meetings").update(f).eq("id", id);
  if (error) return { error: `수정하지 못했습니다: ${error.message}` };
  await audit(s.sb, s.email, "meeting.update", `정모 수정: ${f.date} ${f.title}`);
  done(`/meetings/${id}`);
}

export async function deleteMeeting(id: string): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const { data: m } = await s.sb.from("meetings").select("date,title").eq("id", id).single();
  const { error } = await s.sb.from("meetings").delete().eq("id", id);
  if (error) return { error: `삭제하지 못했습니다: ${error.message}` };
  await audit(s.sb, s.email, "meeting.delete", `정모 삭제: ${m?.date ?? ""} ${m?.title ?? ""}`);
  done(m ? `/calendar?month=${m.date.slice(0, 7)}` : "/calendar");
}

/** 출석 저장: 관리자가 '확인'을 누르면 바뀐 사람만 한 번에 반영한다 (참석한 경우에만 행이 있다) */
export async function saveAttendance(meetingId: string, add: string[], remove: string[]): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  if (add.length === 0 && remove.length === 0) return { ok: "바뀐 내용이 없습니다." };
  if (add.length) {
    const { error } = await s.sb
      .from("attendance")
      .upsert(
        add.map((member_id) => ({ meeting_id: meetingId, member_id, created_by: s.email })),
        { ignoreDuplicates: true },
      );
    if (error) return { error: `저장하지 못했습니다: ${error.message}` };
  }
  if (remove.length) {
    const { error } = await s.sb.from("attendance").delete().eq("meeting_id", meetingId).in("member_id", remove);
    if (error) return { error: `저장하지 못했습니다: ${error.message}` };
  }
  const { data: m } = await s.sb.from("meetings").select("date,title").eq("id", meetingId).single();
  await audit(s.sb, s.email, "attendance.save", `출석 저장: ${m?.date ?? ""} ${m?.title ?? ""} (참석 +${add.length}, 취소 -${remove.length})`);
  revalidatePath("/", "layout");
  return { ok: `저장했습니다. (참석 ${add.length}명 추가, ${remove.length}명 취소)` };
}

// ---------- 휴면 ----------

export async function createDormancy(memberId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const startMonth = str(fd, "start_month");
  const endMonth = str(fd, "end_month");
  const reason = str(fd, "reason");
  if (!reason) return { error: "휴면 사유를 입력해 주세요." };

  const club = await loadClub();
  const member = club.members.find((m) => m.id === memberId);
  if (!member) return { error: "회원을 찾을 수 없습니다." };
  const existing = club.dormancies
    .filter((d) => d.member_id === memberId)
    .map((d) => ({ memberId, startMonth: d.start_month, endMonth: d.end_month }));
  const err = validateDormancy({ startMonth, endMonth }, existing, club.engine.currentMonth, {
    pendingExpulsion: !!club.judgements.get(memberId)?.pendingExpulsion,
    expelled: member.status === "expelled",
  });
  if (err) return { error: err };

  const { data, error } = await s.sb
    .from("dormancies")
    .insert({ member_id: memberId, start_month: startMonth, end_month: endMonth, created_by: s.email })
    .select("id")
    .single();
  if (error) return { error: `저장하지 못했습니다: ${error.message}` };
  await s.sb.from("dormancy_reasons").insert({ dormancy_id: data.id, reason });
  await audit(s.sb, s.email, "dormancy.create", `휴면 지정: ${member.name} ${startMonth}~${endMonth}`, memberId);
  done(`/members/${memberId}`);
}

/** 시작 전·이번 달 시작 휴면은 취소(삭제), 진행 중이면 이번 달부터 활성으로 조기 종료 (D2, D7) */
export async function endDormancy(dormancyId: string): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const { data: d } = await s.sb.from("dormancies").select("*").eq("id", dormancyId).single();
  if (!d) return { error: "휴면 기록을 찾을 수 없습니다." };
  const current = todayKST().slice(0, 7);
  if (monthIndex(d.end_month) < monthIndex(current)) return { error: "이미 끝난 휴면입니다." };
  const { error } =
    monthIndex(d.start_month) >= monthIndex(current)
      ? await s.sb.from("dormancies").delete().eq("id", dormancyId)
      : await s.sb.from("dormancies").update({ end_month: addMonths(current, -1) }).eq("id", dormancyId);
  if (error) return { error: error.message };
  await audit(s.sb, s.email, "dormancy.end", `휴면 종료/취소: ${d.start_month}~${d.end_month}`, d.member_id);
  done(`/members/${d.member_id}`);
}

// ---------- 주의 / 강퇴 ----------

export async function confirmExpulsion(memberId: string, triggerMonth: string): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const club = await loadClub();
  const member = club.members.find((m) => m.id === memberId);
  if (!member || club.judgements.get(memberId)?.pendingExpulsion !== triggerMonth)
    return { error: "강퇴 대상 상태가 바뀌었습니다. 새로고침해 주세요." };
  const { error } = await s.sb
    .from("expulsion_decisions")
    .insert({ member_id: memberId, trigger_month: triggerMonth, decision: "confirmed", decided_by: s.email });
  if (error) return { error: error.message };
  await s.sb.from("members").update({ status: "expelled", expelled_at: club.today }).eq("id", memberId);
  await audit(s.sb, s.email, "expulsion.confirm", `강퇴 확정: ${displayName(member)} (${formatMonth(triggerMonth)} 불참으로 2회 누적)`, memberId);
  done("/warnings");
}

export async function holdExpulsion(memberId: string, triggerMonth: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const reason = str(fd, "reason");
  if (!reason) return { error: "보류 사유를 입력해 주세요." };
  const { error } = await s.sb
    .from("expulsion_decisions")
    .insert({ member_id: memberId, trigger_month: triggerMonth, decision: "held", reason, decided_by: s.email });
  if (error) return { error: error.message };
  await audit(s.sb, s.email, "expulsion.hold", `강퇴 보류 (${formatMonth(triggerMonth)}): ${reason}`, memberId);
  done("/warnings");
}

export async function cancelWarning(memberId: string, absenceMonth: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const reason = str(fd, "reason");
  if (!reason) return { error: "취소 사유를 입력해 주세요." };
  const { error } = await s.sb
    .from("warning_cancellations")
    .insert({ member_id: memberId, absence_month: absenceMonth, reason, cancelled_by: s.email });
  if (error) return { error: error.message };
  await audit(s.sb, s.email, "warning.cancel", `주의 취소 (${formatMonth(absenceMonth)}): ${reason}`, memberId);
  done("/warnings");
}

// ---------- 설정 ----------

export async function addAdmin(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const email = str(fd, "email").toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "이메일 주소를 확인해 주세요." };
  const { error } = await s.sb.from("admins").insert({ email, added_by: s.email });
  if (error) return { error: error.code === "23505" ? "이미 관리자입니다." : error.message };
  await audit(s.sb, s.email, "admin.add", `관리자 추가: ${email}`);
  revalidatePath("/settings");
  return { ok: `${email} 님을 관리자로 추가했습니다.` };
}

export async function removeAdmin(email: string): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const { error } = await s.sb.from("admins").delete().eq("email", email);
  if (error) return { error: error.message.includes("최소 1명") ? "관리자는 최소 1명이 있어야 합니다." : error.message };
  await audit(s.sb, s.email, "admin.remove", `관리자 해제: ${email}`);
  done(email === s.email ? "/calendar" : "/settings");
}

export async function setViewerCode(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await admin();
  if (!s) return NOT_ADMIN;
  const code = str(fd, "code");
  if (code && code.length < 4) return { error: "입장 코드는 4자 이상으로 정해 주세요." };
  const { error } = await s.sb
    .from("settings")
    .update({ viewer_code_hash: code ? await viewerCodeHash(code) : null })
    .eq("id", 1);
  if (error) return { error: error.message };
  await audit(s.sb, s.email, "settings.viewer_code", code ? "입장 코드 변경" : "입장 코드 해제");
  revalidatePath("/settings");
  return { ok: code ? "입장 코드를 바꿨습니다. 기존에 입장한 사람도 새 코드를 입력해야 합니다." : "입장 코드를 껐습니다. 링크만 있으면 누구나 볼 수 있습니다." };
}

// ---------- 로그인 / 입장 ----------

export async function sendLoginCode(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await getSession();
  const email = str(fd, "email").toLowerCase();
  if (!email) return { error: "이메일을 입력해 주세요." };
  const { data: isAdmin } = await sb.rpc("is_admin_email", { p_email: email });
  if (isAdmin !== true) return { error: "관리자로 등록된 이메일이 아닙니다." };
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  // 메일 링크를 어느 브라우저에서 열어도 로그인되도록 implicit 방식으로 보낸다.
  // (PKCE 방식은 메일을 요청한 브라우저에서만 링크가 동작해서, 휴대폰 메일 앱에서 열면 실패한다)
  const env = supabaseEnv()!;
  const mailer = createSupabaseClient(env.url, env.key, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await mailer.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: `메일을 보내지 못했습니다: ${error.message}` };
  redirect(`/login?email=${encodeURIComponent(email)}`);
}

export async function verifyLoginCode(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await getSession();
  const email = str(fd, "email").toLowerCase();
  const token = str(fd, "token").replace(/\s/g, "");
  const { error } = await sb.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { error: "코드가 맞지 않거나 만료되었습니다." };
  done("/calendar");
}

/** 메일 링크로 돌아왔을 때: 주소의 # 뒤에 담긴 토큰으로 로그인 세션(쿠키)을 만든다 */
export async function completeLinkLogin(accessToken: string, refreshToken: string): Promise<ActionResult> {
  const { sb } = await getSession();
  const { data, error } = await sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error || !data.session) return { error: "로그인 링크가 만료되었거나 이미 사용되었습니다. 다시 메일을 받아 주세요." };
  const { data: isAdmin } = await sb.rpc("is_admin");
  if (isAdmin !== true) {
    await sb.auth.signOut();
    return { error: "관리자로 등록된 이메일이 아닙니다." };
  }
  done("/calendar");
}

export async function signOut() {
  const { sb } = await getSession();
  await sb.auth.signOut();
  done("/calendar");
}

export async function enterViewer(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await getSession();
  const hash = await viewerCodeHash(str(fd, "code"));
  const { data: ok } = await sb.rpc("viewer_access_ok", { p_hash: hash });
  if (ok !== true) return { error: "입장 코드가 맞지 않습니다." };
  (await cookies()).set(VIEWER_COOKIE, hash, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  const next = str(fd, "next");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/calendar");
}
