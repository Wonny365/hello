-- 보드게임 동호회 출석 관리 — 초기 스키마
-- 주의·강퇴 대상은 저장하지 않고 앱이 출석/정모/휴면 기록에서 계산한다 (PRD §4, src/lib/rules.ts).
-- 여기에는 원본 기록과 관리자 결정만 저장한다.
--
-- 권한: 읽기는 누구나(공개 컬럼만), 쓰기는 admins 테이블에 이메일이 있는 로그인 사용자만.
-- 연락처·메모·휴면 사유·관리자 목록·설정·변경 이력은 관리자만 읽을 수 있다.

-- ---------- 관리자 ----------

create table public.admins (
  email text primary key check (email = lower(email)),
  added_by text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 로그인 화면에서 관리자 이메일인지 확인할 때만 사용 (관리자가 아니면 로그인 코드를 보내지 않음)
create or replace function public.is_admin_email(p_email text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where email = lower(trim(p_email)));
$$;

-- 관리자는 최소 1명 유지 (S-1)
create or replace function public.keep_one_admin()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.admins) = 0 then
    raise exception '관리자는 최소 1명이 있어야 합니다.';
  end if;
  return null;
end;
$$;
create constraint trigger admins_keep_one
  after delete on public.admins
  deferrable initially deferred
  for each row execute function public.keep_one_admin();

-- ---------- 회원 ----------

create table public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  nickname text,
  joined_at date not null default ((now() at time zone 'Asia/Seoul')::date),
  status text not null default 'active' check (status in ('active', 'expelled')),
  expelled_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'expelled') = (expelled_at is not null))
);

-- 관리자만 볼 수 있는 회원 정보
create table public.member_private (
  member_id uuid primary key references public.members (id) on delete cascade,
  phone text,
  memo text
);

-- ---------- 정모 (번개는 다루지 않음) ----------

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  start_time time,
  location text,
  title text not null default '정모',
  memo text,
  created_at timestamptz not null default now()
);
create index meetings_date_idx on public.meetings (date);

-- 참석한 경우에만 행이 있다
create table public.attendance (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  created_by text,
  created_at timestamptz not null default now(),
  primary key (meeting_id, member_id)
);
create index attendance_member_idx on public.attendance (member_id);

-- ---------- 휴면 ----------

create table public.dormancies (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  start_month text not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  end_month text not null check (end_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_by text,
  created_at timestamptz not null default now(),
  check (end_month >= start_month)
);
create index dormancies_member_idx on public.dormancies (member_id);

create table public.dormancy_reasons (
  dormancy_id uuid primary key references public.dormancies (id) on delete cascade,
  reason text not null
);

-- ---------- 관리자 결정 ----------

create table public.warning_cancellations (
  member_id uuid not null references public.members (id) on delete cascade,
  absence_month text not null check (absence_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  reason text not null,
  cancelled_by text,
  created_at timestamptz not null default now(),
  primary key (member_id, absence_month)
);

create table public.expulsion_decisions (
  member_id uuid not null references public.members (id) on delete cascade,
  trigger_month text not null check (trigger_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  decision text not null check (decision in ('confirmed', 'held')),
  reason text,
  decided_by text,
  decided_at timestamptz not null default now(),
  primary key (member_id, trigger_month),
  check (decision = 'confirmed' or length(trim(coalesce(reason, ''))) > 0)
);

-- ---------- 설정 / 변경 이력 ----------

create table public.settings (
  id int primary key default 1 check (id = 1),
  viewer_code_hash text
);
insert into public.settings (id) values (1);

-- 열람자 입장 코드 확인: 코드가 없으면 누구나 통과
create or replace function public.viewer_access_ok(p_hash text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select viewer_code_hash is null or viewer_code_hash = p_hash from public.settings where id = 1), true);
$$;

-- 회원이 삭제되면 그 회원과 관련된 이력도 함께 지워진다 (개인정보를 남기지 않음, PRD §4.5)
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor text,
  action text not null,
  summary text,
  member_id uuid references public.members (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------- RLS ----------

alter table public.admins enable row level security;
alter table public.members enable row level security;
alter table public.member_private enable row level security;
alter table public.meetings enable row level security;
alter table public.attendance enable row level security;
alter table public.dormancies enable row level security;
alter table public.dormancy_reasons enable row level security;
alter table public.warning_cancellations enable row level security;
alter table public.expulsion_decisions enable row level security;
alter table public.settings enable row level security;
alter table public.audit_logs enable row level security;

-- 누구나 읽고, 관리자만 쓴다
do $$
declare t text;
begin
  foreach t in array array['members', 'meetings', 'attendance', 'dormancies', 'warning_cancellations', 'expulsion_decisions']
  loop
    execute format('create policy "%1$s: 누구나 읽기" on public.%1$I for select to anon, authenticated using (true)', t);
    execute format('create policy "%1$s: 관리자 쓰기" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;

  foreach t in array array['admins', 'member_private', 'dormancy_reasons', 'settings', 'audit_logs']
  loop
    execute format('create policy "%1$s: 관리자 전용" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end;
$$;

revoke all on function public.is_admin_email(text) from public;
grant execute on function public.is_admin_email(text) to anon, authenticated;
grant execute on function public.viewer_access_ok(text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Data API 접근 권한 ----------
-- 프로젝트 생성 때 "Grant API access to new tables automatically"를 끄면 테이블이 API에 노출되지 않으므로 직접 허용한다.
-- 실제로 누가 무엇을 할 수 있는지는 위의 RLS 정책이 결정한다.
grant usage on schema public to anon, authenticated;
grant select on public.members, public.meetings, public.attendance, public.dormancies,
  public.warning_cancellations, public.expulsion_decisions to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
