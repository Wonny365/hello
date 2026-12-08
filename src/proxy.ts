import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const VIEWER_COOKIE = "bg_viewer";
const OPEN_PATHS = ["/enter", "/login", "/auth", "/setup"];

/**
 * 1) Supabase 로그인 세션 갱신
 * 2) 열람자 입장 코드 확인: 설정에서 코드를 켜면, 관리자가 아닌 사람은 코드를 입력해야 들어올 수 있다.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
  const path = request.nextUrl.pathname;
  if (!url || !key) {
    return path === "/setup" ? NextResponse.next() : NextResponse.redirect(new URL("/setup", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (OPEN_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return response;

  if (data?.claims?.email) {
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (isAdmin === true) return response;
  }

  const hash = request.cookies.get(VIEWER_COOKIE)?.value ?? "";
  const { data: ok, error } = await supabase.rpc("viewer_access_ok", { p_hash: hash });
  if (!error && ok === false) {
    const to = new URL("/enter", request.url);
    to.searchParams.set("next", path + request.nextUrl.search);
    const redirect = NextResponse.redirect(to);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
