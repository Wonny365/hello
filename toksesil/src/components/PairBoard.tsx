"use client";

import { useState, useTransition } from "react";
import { autoPairAll, createPair, deletePair } from "@/app/actions/teacher";
import { btn } from "./ui";

export interface BoardStudent {
  id: string;
  nickname: string;
  character_name: string | null;
}
export interface BoardRoom {
  id: string;
  a: string; // 왼쪽(내 학급) 학생
  b: string; // 오른쪽(짝 학급) 학생
  messages: number;
}

/** 두 학급 명단을 나란히 놓고, 왼쪽 학생을 오른쪽 학생에게 끌어다 놓거나 차례로 눌러 짝을 짓는다. */
export function PairBoard({ left, right, leftName, rightName, rooms }: {
  left: BoardStudent[]; right: BoardStudent[]; leftName: string; rightName: string; rooms: BoardRoom[];
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const all = new Map([...left, ...right].map((s) => [s.id, s]));
  const count = (id: string) => rooms.filter((r) => r.a === id || r.b === id).length;
  const label = (id: string) => {
    const s = all.get(id);
    return s ? `${s.character_name || "인물 미정"} (${s.nickname})` : "?";
  };

  const run = (fn: () => Promise<{ error?: string; ok?: string } | undefined>) =>
    start(async () => {
      const r = await fn();
      setMsg(r?.error ?? r?.ok ?? null);
    });

  const pair = (a: string, b: string) => {
    setSelected(null);
    run(() => createPair(a, b));
  };

  const column = (list: BoardStudent[], side: "left" | "right", title: string) => (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <h3 className="mb-2 text-sm font-bold">{title} <span className="font-normal text-slate-500">{list.length}명</span></h3>
      <ul className="grid grid-cols-2 gap-1.5">
        {list.map((s) => {
          const n = count(s.id);
          const isSel = selected === s.id;
          const target = side === "right" && selected !== null;
          return (
            <li key={s.id}>
              <button
                draggable={side === "left"}
                onDragStart={() => setSelected(s.id)}
                onDragOver={(e) => side === "right" && selected && e.preventDefault()}
                onDrop={() => side === "right" && selected && pair(selected, s.id)}
                onClick={() => (side === "left" ? setSelected(isSel ? null : s.id) : selected && pair(selected, s.id))}
                disabled={pending}
                className={`w-full rounded-lg border px-2 py-1.5 text-left text-sm transition ${
                  isSel ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200"
                  : target ? "border-dashed border-indigo-300 hover:bg-indigo-50"
                  : n === 0 ? "border-amber-300 bg-amber-50" : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <span className="font-medium">{s.character_name || "인물 미정"}</span>
                <span className="text-slate-500"> · {s.nickname}</span>
                <span className="float-right text-xs text-slate-400">{n === 0 ? "짝 없음" : `짝 ${n}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button disabled={pending} className={btn.primary}
          onClick={() => window.confirm("아직 짝이 없는 학생끼리 이름순으로 짝을 지을까요? 남는 학생은 상대 학급 학생에게 1:2로 붙여요.") && run(autoPairAll)}>
          남은 학생 자동 짝 짓기
        </button>
        <p className="text-sm text-slate-500">
          {selected ? <>오른쪽에서 <b>{label(selected)}</b>의 짝을 누르세요.</> : "왼쪽 학생을 누르거나 끌어서 오른쪽 학생에게 놓으면 짝이 돼요. 노란 칸은 아직 짝이 없는 학생이에요."}
        </p>
        {msg && <p className="ml-auto rounded-lg bg-amber-50 px-3 py-1 text-sm text-amber-900">{msg}</p>}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {column(left, "left", leftName)}
        {column(right, "right", rightName)}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <h3 className="mb-2 text-sm font-bold">짝 목록 <span className="font-normal text-slate-500">{rooms.length}쌍</span></h3>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          {rooms.map((r) => (
            <li key={r.id} className="flex items-center gap-2 border-b border-slate-100 py-1">
              <span className="flex-1">{label(r.a)} ↔ {label(r.b)}</span>
              <span className="text-xs text-slate-400">톡 {r.messages}</span>
              <button disabled={pending} className="text-xs text-red-500 hover:underline"
                onClick={() => window.confirm(r.messages > 0 ? `이 짝의 톡 ${r.messages}개도 함께 지워져요. 짝을 풀까요?` : "짝을 풀까요?") && run(() => deletePair(r.id))}>
                풀기
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
