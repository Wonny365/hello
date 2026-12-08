"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { completeLinkLogin } from "@/app/actions";

/** 메일 링크 → Supabase → 이 페이지#access_token=...&refresh_token=... 로 돌아온다 */
export function LinkLogin() {
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access = hash.get("access_token");
    const refresh = hash.get("refresh_token");
    // 토큰이 주소창·방문 기록에 남지 않도록 바로 지운다
    window.history.replaceState(null, "", window.location.pathname);
    if (!access || !refresh) {
      queueMicrotask(() =>
        setError(
          hash.get("error_description")?.replace(/\+/g, " ") ??
            "로그인 링크가 올바르지 않습니다. 다시 메일을 받아 주세요.",
        ),
      );
      return;
    }
    completeLinkLogin(access, refresh).then((res) => {
      if (res?.error) setError(res.error);
    });
  }, []);

  if (!error) return <p className="text-sm text-slate-600">로그인하는 중…</p>;
  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      <Link href="/login" className="text-sm text-indigo-600 underline">
        로그인 화면으로
      </Link>
    </div>
  );
}
