-- 톡서실 — 초기 스키마 (MVP)
--
-- 사람
--   교사: teachers 테이블에 이메일이 있는 Supabase Auth 사용자 (대시보드에서 계정 생성)
--   학생: 교사가 앱에서 일괄 발급하는 Auth 사용자. 실명은 저장하지 않고 닉네임만 둔다.
--
-- 구조
--   exchanges 1 ── 2 classes 1 ── N students
--   exchanges 1 ── N rooms (짝 = 서로 다른 학급 학생 2명) 1 ── N messages
--
-- 권한 원칙 (PRD 완성 기준)
--   학생은 자기 짝과의 대화만, 교사는 자기 학급과 짝 학급의 대화만 볼 수 있다.
--   톡(messages)은 서버(보내기 전 필터 통과 후)만 쓸 수 있고, 사용 시간 밖 전송은 DB 트리거가 막는다.

-- ============================================================
-- 테이블
-- ============================================================

create table public.teachers (
  email text primary key check (email = lower(email)),
  name text,
  created_at timestamptz not null default now()
);

-- 두 학급의 교류 단위. 사용 시간 등 설정은 두 교사가 함께 쓴다.
create table public.exchanges (
  id uuid primary key default gen_random_uuid(),
  send_start time not null default '08:00',
  send_end time not null default '15:00',
  weekdays_only boolean not null default true,
  talk_start date,            -- 톡 기간 시작 (비우면 제한 없음)
  talk_end date,              -- 톡 기간 종료 (비우면 제한 없음)
  paused boolean not null default false,
  banned_words text[] not null default '{}', -- 교사가 추가하는 금지어 (보내기 전 필터)
  report_open boolean not null default false, -- 확장: 대화 리포트 열기
  story_open boolean not null default false,  -- 확장: 공동 이야기 열기
  updated_at timestamptz not null default now(),
  check (send_start < send_end),
  check (talk_start is null or talk_end is null or talk_start <= talk_end)
);

create or replace function public.gen_class_code()
returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 6);
$$;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default public.gen_class_code(),
  name text not null check (length(trim(name)) between 1 and 40), -- 예: 6학년 2반 (교사에게만 보임)
  book_title text check (length(book_title) <= 80),
  teacher_email text not null unique references public.teachers (email) on delete cascade,
  exchange_id uuid references public.exchanges (id) on delete set null,
  created_at timestamptz not null default now()
);

-- 학생 계정. id = auth.users.id. 인물(이름·한 줄 소개)은 교사가 배정한다.
create table public.students (
  id uuid primary key references auth.users (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  nickname text not null check (length(trim(nickname)) between 1 and 20),
  character_name text check (length(character_name) <= 30),
  character_intro text check (length(character_intro) <= 80),
  created_at timestamptz not null default now(),
  unique (class_id, nickname)
);
create index on public.students (class_id);

-- 학생이 직접 쓰는 내 인물 카드 (짝에게는 보이지 않음)
create table public.character_cards (
  student_id uuid primary key references public.students (id) on delete cascade,
  personality text check (length(personality) <= 500),
  speech text check (length(speech) <= 500),
  situation text check (length(situation) <= 500),
  pages text check (length(pages) <= 200),
  updated_at timestamptz not null default now()
);

-- 톡방 = 짝. 한 학생이 여러 방에 있을 수 있다 (인원이 다르면 1:2).
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges (id) on delete cascade,
  student_a uuid not null references public.students (id) on delete cascade,
  student_b uuid not null references public.students (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (student_a <> student_b),
  unique (student_a, student_b)
);
create index on public.rooms (exchange_id);
create index on public.rooms (student_a);
create index on public.rooms (student_b);

create table public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  sender_id uuid not null references public.students (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 500),
  question_type text check (question_type in ('fact', 'feeling', 'whatif', 'connect')), -- 확장 4월
  evidence_type text check (evidence_type in ('book', 'imagine')),                     -- 확장 4월
  evidence_page text check (length(evidence_page) <= 20),
  created_at timestamptz not null default now()
);
create index on public.messages (room_id, created_at);

-- 읽음 표시: 방마다 학생이 마지막으로 읽은 시각
create table public.room_reads (
  room_id uuid not null references public.rooms (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (room_id, student_id)
);

-- "선생님께 알리기"
create table public.reports (
  id bigint generated always as identity primary key,
  message_id bigint not null references public.messages (id) on delete cascade,
  reporter_id uuid not null references public.students (id) on delete cascade,
  note text check (length(note) <= 200),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (message_id, reporter_id)
);

-- 보내기 전 필터에 걸린 기록. 문장은 저장하지 않고 종류만 남긴다 (연락처가 들어 있을 수 있으므로).
create table public.filter_events (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.students (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  category text not null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 권한 도우미 (security definer: RLS를 거치지 않고 소속만 확인)
-- ============================================================

create or replace function public.jwt_email()
returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from teachers where email = jwt_email());
$$;

create or replace function public.my_class_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from classes where teacher_email = jwt_email();
$$;

-- 교사: 내 학급과 연결된 교류 / 학생: 내 학급의 교류
create or replace function public.my_exchange_id()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select exchange_id from classes where teacher_email = jwt_email()),
    (select c.exchange_id from students s join classes c on c.id = s.class_id where s.id = auth.uid())
  );
$$;

-- 교사가 볼 수 있는 학급: 내 학급 + 짝 학급
create or replace function public.teacher_class_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from classes where teacher_email = jwt_email()
  union
  select c.id from classes c
  join classes mine on mine.teacher_email = jwt_email()
  where mine.exchange_id is not null and c.exchange_id = mine.exchange_id;
$$;

create or replace function public.in_room(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from rooms where id = p_room and auth.uid() in (student_a, student_b));
$$;

create or replace function public.teacher_sees_room(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from rooms r join classes c on c.exchange_id = r.exchange_id
    where r.id = p_room and c.teacher_email = jwt_email()
  );
$$;

-- 내 짝들 (학생)
create or replace function public.my_partner_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select case when student_a = auth.uid() then student_b else student_a end
  from rooms where auth.uid() in (student_a, student_b);
$$;

-- 지금 톡을 보낼 수 없는 이유 (보낼 수 있으면 null). 한국 시간 기준.
create or replace function public.send_block_reason(p_exchange uuid, p_at timestamptz default now())
returns text language plpgsql stable security definer set search_path = public as $$
declare
  e exchanges;
  local_ts timestamp := p_at at time zone 'Asia/Seoul';
begin
  select * into e from exchanges where id = p_exchange;
  if not found then return '짝 학급이 아직 연결되지 않았어요.'; end if;
  if e.paused then return '선생님이 톡을 잠시 멈췄어요.'; end if;
  if e.talk_start is not null and local_ts::date < e.talk_start then return '아직 톡 기간이 시작되지 않았어요.'; end if;
  if e.talk_end is not null and local_ts::date > e.talk_end then return '톡 기간이 끝났어요.'; end if;
  if e.weekdays_only and extract(isodow from local_ts) in (6, 7) then return '주말에는 톡을 읽기만 할 수 있어요.'; end if;
  if local_ts::time < e.send_start or local_ts::time >= e.send_end then
    return format('톡은 %s~%s에만 보낼 수 있어요.', to_char(e.send_start, 'HH24:MI'), to_char(e.send_end, 'HH24:MI'));
  end if;
  return null;
end;
$$;

-- 학생 로그인: 학급코드 + 닉네임 → 학생 id (비밀번호 확인은 Supabase Auth가 한다)
create or replace function public.find_student(p_code text, p_nickname text)
returns uuid language sql stable security definer set search_path = public as $$
  select s.id from students s join classes c on c.id = s.class_id
  where c.code = upper(trim(p_code)) and s.nickname = trim(p_nickname);
$$;

-- 짝 학급 연결: 상대 교사의 학급코드로 두 학급을 하나의 교류로 묶는다.
create or replace function public.link_class(p_partner_code text)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  mine classes;
  partner classes;
  new_id uuid;
begin
  select * into mine from classes where teacher_email = jwt_email();
  if not found then raise exception '먼저 내 학급을 만들어 주세요.'; end if;
  select * into partner from classes where code = upper(trim(p_partner_code));
  if not found then raise exception '학급코드를 찾을 수 없어요.'; end if;
  if partner.id = mine.id then raise exception '내 학급코드가 아니라 짝 학급의 코드를 넣어 주세요.'; end if;
  if mine.exchange_id is not null then raise exception '이미 짝 학급과 연결되어 있어요.'; end if;
  if partner.exchange_id is not null then raise exception '상대 학급은 이미 다른 학급과 연결되어 있어요.'; end if;
  insert into exchanges default values returning id into new_id;
  update classes set exchange_id = new_id where id in (mine.id, partner.id);
  return new_id;
end;
$$;

-- 연결 해제: 아직 짝(톡방)이 하나도 없을 때만
create or replace function public.unlink_class()
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  ex uuid := (select exchange_id from classes where teacher_email = jwt_email());
begin
  if ex is null then raise exception '연결된 짝 학급이 없어요.'; end if;
  if exists (select 1 from rooms where exchange_id = ex) then
    raise exception '짝 배정을 모두 지운 뒤에 연결을 해제할 수 있어요.';
  end if;
  update classes set exchange_id = null where exchange_id = ex;
  delete from exchanges where id = ex;
end;
$$;

-- 교사 현황판 집계 (호출한 사람의 RLS가 그대로 적용된다)
create or replace function public.room_stats()
returns table (room_id uuid, total int, last_at timestamptz, last_sender uuid, per_sender jsonb)
language sql stable security invoker set search_path = public as $$
  with c as (
    select m.room_id, m.sender_id, count(*)::int as n, max(m.id) as last_id
    from messages m group by m.room_id, m.sender_id
  ), r as (
    select c.room_id, sum(c.n)::int as total, max(c.last_id) as last_id, jsonb_object_agg(c.sender_id, c.n) as per_sender
    from c group by c.room_id
  )
  select r.room_id, r.total, m.created_at, m.sender_id, r.per_sender
  from r join messages m on m.id = r.last_id;
$$;

create or replace function public.filter_stats()
returns table (student_id uuid, category text, n int)
language sql stable security invoker set search_path = public as $$
  select f.student_id, f.category, count(*)::int from filter_events f group by 1, 2;
$$;

-- ============================================================
-- 무결성 트리거
-- ============================================================

-- 톡방의 두 학생은 같은 교류의 서로 다른 학급이어야 한다.
create or replace function public.check_room()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ca classes;
  cb classes;
begin
  select c.* into ca from students s join classes c on c.id = s.class_id where s.id = new.student_a;
  select c.* into cb from students s join classes c on c.id = s.class_id where s.id = new.student_b;
  if ca.id = cb.id then raise exception '같은 학급 학생끼리는 짝이 될 수 없어요.'; end if;
  if ca.exchange_id is distinct from new.exchange_id or cb.exchange_id is distinct from new.exchange_id then
    raise exception '연결된 두 학급의 학생끼리만 짝이 될 수 있어요.';
  end if;
  return new;
end;
$$;
create trigger rooms_check before insert or update on public.rooms
  for each row execute function public.check_room();

-- 톡 보내기: 보낸 사람은 방의 학생이어야 하고, 사용 시간 안이어야 한다 (서버 키로 넣어도 적용).
create or replace function public.check_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r rooms;
  reason text;
begin
  select * into r from rooms where id = new.room_id;
  if new.sender_id not in (r.student_a, r.student_b) then raise exception '이 톡방의 학생이 아니에요.'; end if;
  reason := send_block_reason(r.exchange_id, now());
  if reason is not null then raise exception '%', reason using errcode = 'P0001', hint = 'send_blocked'; end if;
  new.created_at := now();
  return new;
end;
$$;
create trigger messages_check before insert on public.messages
  for each row execute function public.check_message();

-- 보낸 톡은 고칠 수 없다 (연구 데이터 보존)
create or replace function public.forbid_update()
returns trigger language plpgsql as $$
begin
  raise exception '보낸 톡은 고칠 수 없어요.';
end;
$$;
create trigger messages_no_update before update on public.messages
  for each row execute function public.forbid_update();

-- ============================================================
-- RLS
-- ============================================================

alter table public.teachers enable row level security;
alter table public.exchanges enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.character_cards enable row level security;
alter table public.rooms enable row level security;
alter table public.messages enable row level security;
alter table public.room_reads enable row level security;
alter table public.reports enable row level security;
alter table public.filter_events enable row level security;

create policy "교사 본인" on public.teachers for select to authenticated using (email = jwt_email());

create policy "교류 보기" on public.exchanges for select to authenticated using (id = my_exchange_id());
create policy "교사 교류 설정" on public.exchanges for update to authenticated
  using (is_teacher() and id = my_exchange_id()) with check (is_teacher() and id = my_exchange_id());

-- 학급 정보(학교·반 이름)는 교사에게만 보인다. 학생에게는 상대 학교를 드러내지 않는다.
create policy "교사 학급 보기" on public.classes for select to authenticated using (id in (select teacher_class_ids()));
create policy "교사 학급 만들기" on public.classes for insert to authenticated
  with check (is_teacher() and teacher_email = jwt_email() and exchange_id is null);
create policy "교사 학급 고치기" on public.classes for update to authenticated
  using (teacher_email = jwt_email()) with check (teacher_email = jwt_email());

create policy "학생 보기" on public.students for select to authenticated using (
  id = auth.uid()
  or id in (select my_partner_ids())
  or class_id in (select teacher_class_ids())
);
create policy "교사 인물 배정" on public.students for update to authenticated
  using (class_id = my_class_id()) with check (class_id = my_class_id());

create policy "내 인물 카드" on public.character_cards for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "교사 인물 카드 보기" on public.character_cards for select to authenticated using (
  exists (select 1 from students s where s.id = student_id and s.class_id in (select teacher_class_ids()))
);

create policy "톡방 보기" on public.rooms for select to authenticated using (
  auth.uid() in (student_a, student_b) or (is_teacher() and exchange_id = my_exchange_id())
);
create policy "교사 짝 짓기" on public.rooms for insert to authenticated
  with check (is_teacher() and exchange_id = my_exchange_id());
create policy "교사 짝 풀기" on public.rooms for delete to authenticated
  using (is_teacher() and exchange_id = my_exchange_id());

-- messages: 읽기만 정책으로 열고, 쓰기는 서버(필터 통과 후)만 한다.
create policy "톡 보기" on public.messages for select to authenticated using (in_room(room_id) or teacher_sees_room(room_id));

create policy "읽음 보기" on public.room_reads for select to authenticated using (in_room(room_id) or teacher_sees_room(room_id));
create policy "읽음 표시" on public.room_reads for insert to authenticated
  with check (student_id = auth.uid() and in_room(room_id));
create policy "읽음 갱신" on public.room_reads for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid() and in_room(room_id));

create policy "선생님께 알리기" on public.reports for insert to authenticated with check (
  reporter_id = auth.uid()
  and exists (select 1 from messages m where m.id = message_id and in_room(m.room_id) and m.sender_id <> auth.uid())
);
create policy "신고 보기" on public.reports for select to authenticated using (
  reporter_id = auth.uid()
  or exists (select 1 from messages m where m.id = message_id and teacher_sees_room(m.room_id))
);
create policy "신고 처리" on public.reports for update to authenticated using (
  exists (select 1 from messages m where m.id = message_id and teacher_sees_room(m.room_id))
);

create policy "필터 기록 보기" on public.filter_events for select to authenticated using (teacher_sees_room(room_id));

-- ============================================================
-- Data API 권한 (새 프로젝트는 자동 부여가 꺼져 있을 수 있어 명시한다)
-- ============================================================

grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;

grant select on all tables in schema public to authenticated;
grant insert on public.classes to authenticated;
grant update (name, book_title) on public.classes to authenticated;
grant update (character_name, character_intro) on public.students to authenticated;
grant insert, update (student_id, personality, speech, situation, pages, updated_at) on public.character_cards to authenticated;
grant insert, delete on public.rooms to authenticated;
grant insert, update (room_id, student_id, last_read_at) on public.room_reads to authenticated;
grant insert (message_id, reporter_id, note), update (resolved_at) on public.reports to authenticated;
grant update (send_start, send_end, weekdays_only, talk_start, talk_end, paused, banned_words, updated_at)
  on public.exchanges to authenticated;
grant usage on all sequences in schema public to authenticated;

grant execute on function public.find_student(text, text) to anon, authenticated;
grant execute on function
  public.jwt_email(), public.is_teacher(), public.my_class_id(), public.my_exchange_id(),
  public.teacher_class_ids(), public.in_room(uuid), public.teacher_sees_room(uuid), public.my_partner_ids(),
  public.send_block_reason(uuid, timestamptz), public.link_class(text), public.unlink_class(),
  public.gen_class_code(), public.room_stats(), public.filter_stats()
  to authenticated;

-- 서버 키(service_role)는 학생 계정 발급과 톡 저장에 쓴다.
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ============================================================
-- 실시간 톡 (Supabase Realtime)
-- ============================================================

alter publication supabase_realtime add table public.messages, public.room_reads;
