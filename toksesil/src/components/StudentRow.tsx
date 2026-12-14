"use client";

import { useState, useTransition } from "react";
import { deleteStudent, resetStudentPassword, updateCharacter } from "@/app/actions/teacher";
import { ActionForm, SubmitButton } from "./ActionForm";
import { input } from "./ui";

export interface StudentInfo {
  id: string;
  nickname: string;
  character_name: string | null;
  character_intro: string | null;
}

export function StudentRow({ s, editable }: { s: StudentInfo; editable: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!editable) {
    return (
      <tr className="border-t border-line">
        <td className="py-2 pr-3 font-medium">{s.nickname}</td>
        <td className="py-2 pr-3">{s.character_name || <span className="text-ink-faint">미정</span>}</td>
        <td className="py-2 pr-3 text-ink-soft" colSpan={2}>{s.character_intro}</td>
      </tr>
    );
  }
  return (
    <tr className="border-t border-line align-top">
      <td className="py-2 pr-3 pt-4 font-medium">{s.nickname}</td>
      <td className="py-2 pr-3" colSpan={2}>
        <ActionForm action={updateCharacter.bind(null, s.id)} className="grid grid-cols-[10rem_1fr_auto] items-start gap-2">
          <input name="character_name" defaultValue={s.character_name ?? ""} placeholder="인물 이름" maxLength={30} className={input} aria-label={`${s.nickname} 학생이 맡을 인물 이름`} />
          <input name="character_intro" defaultValue={s.character_intro ?? ""} placeholder="한 줄 소개 (짝에게 보여요)" maxLength={80} className={input} aria-label={`${s.nickname} 인물의 한 줄 소개`} />
          <SubmitButton className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:bg-pencil-tint">저장</SubmitButton>
        </ActionForm>
      </td>
      <td className="whitespace-nowrap py-2 pt-3 text-right text-xs">
        <button disabled={pending} className="rounded px-2 py-1 text-ink-soft hover:bg-paper"
          onClick={() => {
            if (!window.confirm(`${s.nickname}의 비밀번호를 새로 만들까요?`)) return;
            start(async () => { const r = await resetStudentPassword(s.id); setMsg(r?.error ?? r?.ok ?? null); });
          }}>
          비밀번호 재발급
        </button>
        <button disabled={pending} className="rounded px-2 py-1 text-alert hover:bg-alert-tint"
          onClick={() => {
            if (!window.confirm(`${s.nickname} 계정을 지울까요? 이 학생의 짝 배정과 톡이 모두 지워져요.`)) return;
            start(async () => { const r = await deleteStudent(s.id); setMsg(r?.error ?? null); });
          }}>
          삭제
        </button>
        {msg && <p className="mt-1 rounded bg-marker-tint px-2 py-1 text-left font-mono text-sm text-ink">{msg}</p>}
      </td>
    </tr>
  );
}
