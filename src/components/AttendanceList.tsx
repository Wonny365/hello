"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { saveAttendance } from "@/app/actions";

export interface AttendanceRow {
  id: string;
  name: string;
  nickname: string | null;
  attended: boolean;
  dormant: boolean;
  /** 이번 달 아직 다른 정모에도 참석하지 않음 */
  needsThisMonth: boolean;
}

/**
 * A-1 관리자 출석 체크.
 * 이름을 누르면 화면에만 표시되고, 아래 '확인'을 눌러야 저장된다.
 */
export function AttendanceList({ meetingId, rows }: { meetingId: string; rows: AttendanceRow[] }) {
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState(() => new Set(rows.filter((r) => r.attended).map((r) => r.id)));
  const [message, setMessage] = useState<{ error?: string; ok?: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const add = rows.filter((r) => !r.attended && draft.has(r.id)).map((r) => r.id);
  const remove = rows.filter((r) => r.attended && !draft.has(r.id)).map((r) => r.id);
  const changed = add.length + remove.length;

  // 저장하지 않고 창을 닫거나 새로고침하면 경고
  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const toggle = (id: string) => {
    setMessage(null);
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const reset = () => {
    setMessage(null);
    setDraft(new Set(rows.filter((r) => r.attended).map((r) => r.id)));
  };

  const save = () =>
    startTransition(async () => {
      const res = await saveAttendance(meetingId, add, remove);
      setMessage(res ?? null);
    });

  const shown = rows.filter((r) => !q || r.name.includes(q) || r.nickname?.includes(q));

  return (
    <div className={changed ? "pb-20" : ""}>
      <div className="mb-2 flex items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="이름 검색"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <span className="text-sm font-semibold whitespace-nowrap text-indigo-700">
          참석 {draft.size} / {rows.length}
        </span>
      </div>
      {message?.ok && !changed && (
        <p className="mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message.ok}</p>
      )}
      <ul className="divide-y divide-slate-100">
        {shown.map((r) => {
          const on = draft.has(r.id);
          const dirty = on !== r.attended;
          return (
            <li key={r.id} className="flex items-center gap-3 py-1.5">
              <button
                type="button"
                onClick={() => toggle(r.id)}
                aria-pressed={on}
                className={`flex h-10 flex-1 items-center gap-3 rounded-lg px-3 text-left text-sm transition ${
                  on ? "bg-indigo-600 font-semibold text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                } ${dirty ? "ring-2 ring-amber-400 ring-offset-1" : ""}`}
              >
                <span className="text-base">{on ? "✔" : "○"}</span>
                <span className="flex-1">
                  {r.name}
                  {r.nickname && <span className={on ? "text-indigo-200" : "text-slate-400"}> ({r.nickname})</span>}
                </span>
                {dirty && <span className={`text-xs ${on ? "text-amber-200" : "text-amber-600"}`}>저장 전</span>}
                {r.dormant && <span className="text-xs">💤 휴면</span>}
                {!on && r.needsThisMonth && <span className="h-2 w-2 rounded-full bg-amber-500" title="이번 달 아직 미참석" />}
              </button>
              <Link href={`/members/${r.id}`} className="text-xs text-slate-400 hover:text-slate-700">
                정보
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-slate-500">
        이름을 눌러 표시한 뒤 아래 <b>확인</b>을 눌러야 저장돼요. ·{" "}
        <span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />이번 달 아직 정모에 오지 않은 회원
      </p>

      {changed > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-30 px-4 pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-amber-300 bg-white p-3 shadow-lg">
            <div className="flex-1 text-sm">
              <b>{changed}명</b> 변경됨
              <span className="block text-xs text-slate-500">
                참석 +{add.length} · 취소 -{remove.length}
              </span>
              {message?.error && <span className="block text-xs text-red-600">{message.error}</span>}
            </div>
            <button
              type="button"
              onClick={reset}
              disabled={pending}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 disabled:opacity-50"
            >
              되돌리기
            </button>
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {pending ? "저장 중…" : "확인"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
