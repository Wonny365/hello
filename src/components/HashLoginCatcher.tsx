"use client";

import { useEffect } from "react";

/**
 * Supabase에 등록된 Redirect URL이 맞지 않으면 로그인 토큰이 첫 화면 주소(#access_token=...)로 온다.
 * 어느 화면에 도착하든 로그인 처리 화면으로 넘긴다.
 */
export function HashLoginCatcher() {
  useEffect(() => {
    const h = window.location.hash;
    if (h.includes("access_token=") && window.location.pathname !== "/auth/callback") {
      window.location.replace(`/auth/callback${h}`);
    }
  }, []);
  return null;
}
