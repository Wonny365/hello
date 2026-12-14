"use client";

import { startTransition, useActionState, useRef } from "react";
import { issueStudents, type Credential } from "@/app/actions/teacher";
import { btn, input } from "./ui";

/** 학생 계정 일괄 발급 + 로그인 쪽지 인쇄 */
export function IssueStudents({ classCode }: { classCode: string }) {
  const [state, action, pending] = useActionState(issueStudents, undefined);
  const ref = useRef<HTMLTextAreaElement>(null);

  function fillNumbers() {
    const n = Number(window.prompt("몇 명인가요?", "25"));
    if (!ref.current || !Number.isInteger(n) || n < 1 || n > 40) return;
    const prefix = window.prompt("닉네임 앞에 붙일 말 (예: 별 → 별01, 별02 …)", "별") ?? "";
    ref.current.value = Array.from({ length: n }, (_, i) => `${prefix}${String(i + 1).padStart(2, "0")}`).join("\n");
  }

  return (
    <div className="space-y-3">
      <form
        className="space-y-3 print:hidden"
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
      >
        <textarea ref={ref} name="nicknames" rows={8} className={`${input} font-mono`}
          placeholder={"한 줄에 한 명씩 닉네임을 적으세요.\n실명은 적지 마세요.\n예)\n별01\n별02"} />
        <div className="flex gap-2">
          <button type="button" onClick={fillNumbers} className={btn.secondary}>번호로 채우기</button>
          <button type="submit" disabled={pending} className={btn.primary}>{pending ? "만드는 중…" : "계정 만들기"}</button>
        </div>
      </form>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 print:hidden">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 print:hidden">{state.ok}</p>}
      {state?.credentials && state.credentials.length > 0 && <Slips classCode={classCode} credentials={state.credentials} />}
    </div>
  );
}

export function Slips({ classCode, credentials }: { classCode: string; credentials: Credential[] }) {
  return (
    <div className="print-area">
      <button onClick={() => window.print()} className={`${btn.primary} mb-3 print:hidden`}>🖨️ 로그인 쪽지 인쇄</button>
      <div className="grid grid-cols-3 gap-2 print:grid-cols-3">
        {credentials.map((c) => (
          <div key={c.nickname} className="break-inside-avoid rounded-lg border-2 border-dashed border-slate-300 bg-white p-3 text-sm">
            <p className="mb-1 font-bold text-indigo-700">톡서실 입장 쪽지</p>
            <p>학급코드 <b className="font-mono text-base">{classCode}</b></p>
            <p>닉네임 <b className="text-base">{c.nickname}</b></p>
            <p>비밀번호 <b className="font-mono text-base">{c.password}</b></p>
          </div>
        ))}
      </div>
    </div>
  );
}
