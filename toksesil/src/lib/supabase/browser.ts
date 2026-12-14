"use client";

import { createBrowserClient } from "@supabase/ssr";

let client: ReturnType<typeof createBrowserClient> | null = null;

/** 실시간 톡 수신용 브라우저 클라이언트. Publishable 키는 공개용 키라 브라우저에 있어도 된다(권한은 RLS가 막는다). */
export function browserClient(url: string, key: string) {
  client ??= createBrowserClient(url, key);
  return client;
}
