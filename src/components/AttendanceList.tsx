"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { setAttendance } from "@/app/actions";

export interface AttendanceRow {
  id: string;
  name: string;
  nickname: string | null;
  attended: boolean;
  dormant: boolean;
  /** 이번 달 아직 다른 정모에도 참석하지 않음 */
  needsThisMonth: boolean;
}

/** A-1 관리자 출석 체크: 한 번 탭으로 토글 */
export function AttendanceList({ meetingId, rows }: { meetingId: string; rows: AttendanceRow[] }) {
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(
    rows,
    (state, { id, attended }: { id: string; attended: boolean }) =>
      state.map((r) => (r.id === id ? { ...r, attended } : r)),
  );

  const toggle = (r: AttendanceRow) => {
    const next = !r.attended;
    setError(null);
    startTransition(async () => {
      setOptimistic({ id: r.id, attended: next });
      const res = await setAttendance(meetingId, r.id, next);
      if (res?.error) setError(`${r.name}: ${res.error}`);
    });
  };

  const count = optimistic.filter((r) => r.attended).length;
  const shown = optimistic.filter((r) => !q || r.name.includes(q) || r.nickname?.includes(q));

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="이름 검색"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <span className="text-sm font-semibold text-indigo-700 whitespace-nowrap">
          참석 {count} / {optimistic.length}
        </span>
      </div>
      {error && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <ul className="divide-y divide-slate-100">
        {shown.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-1.5">
            <button
              type="button"
              onClick={() => toggle(r)}
              aria-pressed={r.attended}
              className={`flex h-10 flex-1 items-center gap-3 rounded-lg px-3 text-left text-sm transition ${
                r.attended ? "bg-indigo-600 font-semibold text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <span className="text-base">{r.attended ? "✔" : "○"}</span>
              <span className="flex-1">
                {r.name}
                {r.nickname && <span className={r.attended ? "text-indigo-200" : "text-slate-400"}> ({r.nickname})</span>}
              </span>
              {r.dormant && <span className="text-xs">💤 휴면</span>}
              {!r.attended && r.needsThisMonth && (
                <span className="h-2 w-2 rounded-full bg-amber-500" title="이번 달 아직 미참석" />
              )}
            </button>
            <Link href={`/members/${r.id}`} className="text-xs text-slate-400 hover:text-slate-700">
              정보
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">
        <span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />이번 달 아직 정모에 오지 않은 회원
      </p>
    </div>
  );
}
