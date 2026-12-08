import { cache } from "react";
import { createClient, type Supabase } from "./supabase/server";

export const VIEWER_COOKIE = "bg_viewer";

export interface Session {
  sb: Supabase;
  email: string | null;
  isAdmin: boolean;
}

/** 요청당 한 번만 계산되는 현재 사용자 정보 */
export const getSession = cache(async (): Promise<Session> => {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? null;
  let isAdmin = false;
  if (email) {
    const { data: ok } = await sb.rpc("is_admin");
    isAdmin = ok === true;
  }
  return { sb, email, isAdmin };
});

/** 서버 액션 첫 줄에서 호출: 관리자가 아니면 거부 (DB의 RLS도 한 번 더 막는다) */
export async function requireAdmin(): Promise<Session & { email: string }> {
  const s = await getSession();
  if (!s.isAdmin || !s.email) throw new Error("관리자만 할 수 있습니다.");
  return s as Session & { email: string };
}

export async function viewerCodeHash(code: string): Promise<string> {
  const bytes = new TextEncoder().encode(`bgclub-viewer:${code.trim()}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function audit(sb: Supabase, actor: string, action: string, summary: string, memberId?: string) {
  await sb.from("audit_logs").insert({ actor, action, summary, member_id: memberId ?? null });
}
