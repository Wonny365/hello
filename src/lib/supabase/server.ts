import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Supabase 키는 서버에만 둔다(NEXT_PUBLIC_ 아님). 모든 조회·수정은 서버 컴포넌트와 서버 액션에서 한다.
export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export async function createClient() {
  const cookieStore = await cookies(); // 요청마다 렌더링되도록 먼저 쿠키를 읽는다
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

export type Supabase = Awaited<ReturnType<typeof createClient>>;
