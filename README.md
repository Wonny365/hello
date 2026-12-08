# 🎲 초보초보 출석부

정모 출석, 주의, 휴면, 강퇴 대상을 관리하는 모바일 우선 웹앱입니다. 기획 문서는 [`docs/PRD.md`](docs/PRD.md)에 있습니다.

- **관리자**: 회원·정모 등록/수정/삭제, 출석 체크, 휴면 지정, 주의 취소, 강퇴 확정/보류
- **그 외 모든 사람**: 공유 링크로 읽기만 가능 (선택적으로 입장 코드)
- 주의 부여·소멸과 강퇴 대상은 출석 기록에서 **자동 계산**합니다 (`src/lib/rules.ts`)

기술 스택: Next.js 16 (App Router) · Supabase (Postgres + Auth + RLS) · Tailwind CSS · Vitest

---

## 처음 설정하기

### 1. Supabase 프로젝트 만들기
1. <https://supabase.com> 에 GitHub 계정으로 가입하고 **New project**를 만듭니다. 지역은 `Northeast Asia (Seoul)`을 추천합니다.
2. 왼쪽 메뉴 **SQL Editor** → **New query**에 [`supabase/migrations/20261208000000_init.sql`](supabase/migrations/20261208000000_init.sql) 내용을 전부 붙여넣고 **Run**.
3. 같은 SQL Editor에서 첫 관리자 이메일을 등록합니다.
   ```sql
   insert into admins (email) values ('내이메일@example.com');
   ```
   이후 관리자 추가·해제는 앱의 **설정** 탭에서 할 수 있습니다.
4. **Authentication → Emails → Magic Link** 템플릿 본문에 로그인 코드를 넣어 줍니다. 휴대폰에서 메일 링크가 다른 브라우저로 열려도 코드로 로그인할 수 있게 하기 위해서입니다.
   ```html
   <h2>초보초보 출석부 로그인</h2>
   <p>로그인 코드: <strong>{{ .Token }}</strong></p>
   <p><a href="{{ .ConfirmationURL }}">또는 여기를 눌러 로그인</a></p>
   ```
5. **Project Settings → API Keys**(또는 상단 **Connect** 버튼)에서 다음 두 값을 복사해 둡니다.
   - Project URL → `SUPABASE_URL`
   - Publishable key(`sb_publishable_...`, 예전 프로젝트는 anon key) → `SUPABASE_PUBLISHABLE_KEY`

> Supabase 기본 메일 발송은 시간당 몇 통으로 제한됩니다. 관리자 몇 명이 로그인하는 용도로는 충분합니다.

### 2. Vercel에 배포하기
1. <https://vercel.com> 에 GitHub 계정으로 가입하고 **Add New → Project**에서 이 저장소를 가져옵니다.
2. **Environment Variables**에 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`를 넣고 **Deploy**.
3. 배포 주소(예: `https://xxx.vercel.app`)를 Supabase **Authentication → URL Configuration**에 등록합니다.
   - Site URL: `https://xxx.vercel.app`
   - Redirect URLs: `https://xxx.vercel.app/auth/callback`
4. 앱에서 **관리자 로그인** → 등록한 이메일로 받은 코드 입력 → 회원 등록 시작!
5. **설정** 탭에 나오는 주소를 단톡방에 공유하면 회원들이 읽기 전용으로 볼 수 있습니다.

### 로컬에서 실행하기 (개발자용)
```bash
cp .env.example .env.local   # 값 채우기
npm install
npm run dev                  # http://localhost:3000
npm test                     # 규정 엔진 테스트
```

---

## 구조

```
src/lib/rules.ts            모임 규정 엔진 (주의/소멸/강퇴 대상/휴면 검증) + rules.test.ts
src/lib/data.ts             DB에서 기록을 읽어 규정 엔진으로 판정
src/lib/auth.ts             현재 사용자·관리자 여부
src/proxy.ts                로그인 세션 갱신, 열람자 입장 코드 확인
src/app/actions.ts          모든 쓰기(서버 액션) — 첫 줄에서 관리자 확인
src/app/calendar            달력, 월별 출석 현황표
src/app/meetings            정모 상세·출석 체크·등록·수정
src/app/members             회원 목록·상세·등록·수정·삭제·휴면
src/app/warnings            주의 회원 탭 (강퇴 대상, 주의, 이력)
src/app/settings            관리자 계정, 입장 코드, 변경 이력
supabase/migrations         테이블, RLS 권한 규칙
```

### 설계 메모
- **주의는 저장하지 않고 계산합니다.** 출석·정모·휴면 기록과 관리자 결정(주의 취소, 강퇴 확정/보류)만 저장하고, 화면을 열 때마다 규정 엔진이 판정합니다. 그래서 월 마감 배치가 필요 없고, 지난 출석을 고치거나 회원을 삭제하면 결과가 바로 다시 계산됩니다.
- **권한은 두 겹입니다.** 서버 액션에서 관리자인지 확인하고, Supabase RLS가 DB에서 한 번 더 막습니다. Supabase 키는 서버에만 있고 브라우저로 내려가지 않습니다.
- **회원 삭제는 영구 삭제입니다.** 외래키 `ON DELETE CASCADE`로 출석·주의 결정·휴면·변경 이력이 한 번에 지워집니다.
