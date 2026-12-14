import { createServerClient } from "@supabase/ssr";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export function secretKey() {
  return process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? null;
}

/** 로그인한 사용자 권한으로 DB에 접근한다 (RLS 적용) */
export async function createClient() {
  const cookieStore = await cookies();
  const env = supabaseEnv();
  if (!env) throw new Error("SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY 환경 변수가 설정되지 않았습니다.");
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy.ts가 맡는다.
        }
      },
    },
  });
}

/**
 * 서버 키 클라이언트 (RLS 무시). 서버 액션에서 권한을 먼저 확인한 뒤에만 쓴다.
 * 쓰는 곳: 학생 계정 발급·삭제·비밀번호 재설정, 필터를 통과한 톡 저장, 필터 기록.
 */
export function createAdminClient() {
  const env = supabaseEnv();
  const secret = secretKey();
  if (!env || !secret) throw new Error("SUPABASE_SECRET_KEY 환경 변수가 설정되지 않았습니다.");
  return createJsClient(env.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type Supabase = Awaited<ReturnType<typeof createClient>>;
