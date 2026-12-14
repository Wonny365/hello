// 권한(RLS)·사용 시간·필터 우회 시험 — PRD 완성 기준 "학생은 자기 짝과의 대화만, 교사는 자기 학급과 짝 학급의 대화만"
//
// 로컬 Supabase에서 실행한다 (실제 운영 DB에서 돌리지 마세요: 시험용 계정과 데이터를 만들고 지웁니다).
//   npx supabase start
//   npm run test:rls
import { createClient } from "@supabase/supabase-js";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!KEY || !SECRET) throw new Error("SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY 환경 변수가 필요합니다 (npx supabase status 참고).");
if (!/127\.0\.0\.1|localhost/.test(URL)) throw new Error("로컬 Supabase에서만 실행하세요.");

const admin = createClient(URL, SECRET, { auth: { persistSession: false } });
const PW = "rls-test-1234";
const tag = Math.random().toString(36).slice(2, 7);
const created = [];
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => { if (ok) pass++; else fail++; console.log(ok ? "✅" : "❌", name, ok ? "" : extra); };

async function user(email) {
  const { data, error } = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true });
  if (error) throw error;
  created.push(data.user.id);
  return data.user.id;
}
async function login(email) {
  const c = createClient(URL, KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PW });
  if (error) throw error;
  return c;
}
async function teacher(name) {
  const email = `${name}-${tag}@rls.test`;
  await user(email);
  await admin.from("teachers").insert({ email });
  const c = await login(email);
  const { error } = await c.from("classes").insert({ name: `${name} 반`, teacher_email: email });
  if (error) throw error;
  const { data } = await c.from("classes").select().eq("teacher_email", email).single();
  return { c, email, cls: data };
}
async function student(cls, nickname) {
  const id = crypto.randomUUID();
  const email = `${id}@student.toksesil.app`;
  const { error } = await admin.auth.admin.createUser({ id, email, password: PW, email_confirm: true });
  if (error) throw error;
  created.push(id);
  await admin.from("students").insert({ id, class_id: cls.id, nickname });
  return { id, c: await login(email) };
}

try {
  // ---------- 준비: 짝 학급 A·B, 외부 학급 X ----------
  const A = await teacher("a"), B = await teacher("b"), X = await teacher("x");
  const link = await B.c.rpc("link_class", { p_partner_code: A.cls.code });
  check("교사: 상대 학급코드로 연결", !link.error, link.error?.message);
  const ex = link.data;
  await admin.from("exchanges").update({ send_start: "00:00", send_end: "23:59", weekdays_only: false }).eq("id", ex);
  const a1 = await student(A.cls, "a1"), a2 = await student(A.cls, "a2");
  const b1 = await student(B.cls, "b1"), b2 = await student(B.cls, "b2");
  const r1 = await A.c.from("rooms").insert({ exchange_id: ex, student_a: a1.id, student_b: b1.id }).select().single();
  const r2 = await B.c.from("rooms").insert({ exchange_id: ex, student_a: a2.id, student_b: b2.id }).select().single();
  check("교사: 두 학급 학생 짝 짓기", !r1.error && !r2.error, r1.error?.message ?? r2.error?.message);
  const same = await A.c.from("rooms").insert({ exchange_id: ex, student_a: a1.id, student_b: a2.id });
  check("교사: 같은 반끼리는 짝 불가", !!same.error);
  const m1 = await admin.from("messages").insert({ room_id: r1.data.id, sender_id: a1.id, body: "1번 방 톡" }).select().single();
  const m2 = await admin.from("messages").insert({ room_id: r2.data.id, sender_id: a2.id, body: "2번 방 비밀 톡" }).select().single();
  await admin.from("character_cards").insert({ student_id: a2.id, personality: "a2의 메모" });

  // ---------- 학생 ----------
  const sees = (await a1.c.from("messages").select("body")).data.map((m) => m.body);
  check("학생: 자기 짝과의 톡만 보인다", sees.length === 1 && sees[0] === "1번 방 톡", JSON.stringify(sees));
  check("학생: 상대 짝(b1)도 그 톡이 보인다", (await b1.c.from("messages").select("id")).data.length === 1);
  check("학생: 자기 톡방만 보인다", (await a1.c.from("rooms").select("id")).data.length === 1);
  const st = (await a1.c.from("students").select("id")).data.map((s) => s.id).sort();
  check("학생: 나와 짝만 보인다 (같은 반 친구 X)", JSON.stringify(st) === JSON.stringify([a1.id, b1.id].sort()), JSON.stringify(st));
  check("학생: 학교·반 이름이 안 보인다", (await a1.c.from("classes").select("*")).data.length === 0);
  check("학생: 남의 인물 카드 안 보임", (await a1.c.from("character_cards").select("*")).data.length === 0);
  check("학생: 필터를 건너뛰고 직접 톡 저장 불가", !!(await a1.c.from("messages").insert({ room_id: r1.data.id, sender_id: a1.id, body: "010-1234-5678" })).error);
  check("학생: 자기 인물 이름 바꾸기 불가", ((await a1.c.from("students").update({ character_name: "x" }, { count: "exact" }).eq("id", a1.id)).count ?? 0) === 0);
  check("학생: 남의 방 읽음 표시 불가", !!(await a1.c.from("room_reads").upsert({ room_id: r2.data.id, student_id: a1.id })).error);
  check("학생: 자기 방 읽음 표시", !(await a1.c.from("room_reads").upsert({ room_id: r1.data.id, student_id: a1.id })).error);
  check("학생: 스스로 짝 만들기 불가", !!(await a1.c.from("rooms").insert({ exchange_id: ex, student_a: a1.id, student_b: b2.id })).error);
  check("학생: 사용 시간 바꾸기 불가", ((await a1.c.from("exchanges").update({ paused: true }, { count: "exact" }).eq("id", ex)).count ?? 0) === 0);
  check("학생: 남의 방 톡 신고 불가", !!(await a1.c.from("reports").insert({ message_id: m2.data.id, reporter_id: a1.id })).error);
  check("학생: 짝의 톡 신고 가능", !(await b1.c.from("reports").insert({ message_id: m1.data.id, reporter_id: b1.id })).error);
  check("학생: 자기 인물 카드 쓰기", !(await a1.c.from("character_cards").upsert({ student_id: a1.id, personality: "용감함" })).error);

  // ---------- 교사 ----------
  check("짝 학급 교사: 두 학급의 모든 톡이 보인다", (await B.c.from("messages").select("id")).data.length === 2);
  check("짝 학급 교사: 상대 반 학생 인물은 못 바꾼다", ((await B.c.from("students").update({ character_name: "x" }, { count: "exact" }).eq("id", a1.id)).count ?? 0) === 0);
  check("짝 학급 교사: 신고가 보인다", (await B.c.from("reports").select("id")).data.length === 1);
  check("외부 교사: 톡 0개", (await X.c.from("messages").select("id")).data.length === 0);
  check("외부 교사: 학생 0명", (await X.c.from("students").select("id")).data.length === 0);
  check("외부 교사: 톡방 0개", (await X.c.from("rooms").select("id")).data.length === 0);
  check("외부 교사: 신고 0개", (await X.c.from("reports").select("id")).data.length === 0);
  check("외부 교사: 연결된 학급에 끼어들기 불가", !!(await X.c.rpc("link_class", { p_partner_code: A.cls.code })).error);
  check("외부 교사: 남의 교류 설정 변경 불가", ((await X.c.from("exchanges").update({ paused: true }, { count: "exact" }).eq("id", ex)).count ?? 0) === 0);
  check("학생 계정으로는 교사 기능 불가", !!(await a1.c.from("classes").insert({ name: "몰래", teacher_email: "x@x" })).error);

  // ---------- 비로그인 ----------
  const anon = createClient(URL, KEY, { auth: { persistSession: false } });
  const am = await anon.from("messages").select("*");
  check("비로그인: 톡 못 봄", !!am.error || am.data.length === 0);
  check("비로그인: 학생 명단 못 봄", !!(await anon.from("students").select("*")).error);

  // ---------- DB 규칙 (서버 키로도 막힘) ----------
  await admin.from("exchanges").update({ send_start: "05:00", send_end: "05:01", weekdays_only: true }).eq("id", ex);
  const late = await admin.from("messages").insert({ room_id: r1.data.id, sender_id: a1.id, body: "시간 밖" });
  check("DB: 사용 시간 밖 전송 차단", late.error?.hint === "send_blocked", JSON.stringify(late.error));
  await admin.from("exchanges").update({ send_start: "00:00", send_end: "23:59", weekdays_only: false, paused: true }).eq("id", ex);
  check("DB: 일시정지 중 전송 차단", !!(await admin.from("messages").insert({ room_id: r1.data.id, sender_id: a1.id, body: "정지" })).error);
  check("DB: 보낸 톡은 고칠 수 없다", !!(await admin.from("messages").update({ body: "고침" }).eq("id", m1.data.id)).error);
  await admin.from("exchanges").update({ paused: false }).eq("id", ex);
  check("DB: 방에 없는 학생 이름으로 저장 불가", !!(await admin.from("messages").insert({ room_id: r1.data.id, sender_id: a2.id, body: "사칭" })).error);
} finally {
  // 정리: 계정을 지우면 학생·톡이 함께 지워진다
  await admin.from("classes").delete().like("teacher_email", `%-${tag}@rls.test`);
  await admin.from("teachers").delete().like("email", `%-${tag}@rls.test`);
  await admin.from("exchanges").delete().not("id", "in", `(${((await admin.from("classes").select("exchange_id")).data ?? []).map((c) => c.exchange_id).filter(Boolean).join(",") || "00000000-0000-0000-0000-000000000000"})`);
  for (const id of created) await admin.auth.admin.deleteUser(id);
}
console.log(`\n${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
