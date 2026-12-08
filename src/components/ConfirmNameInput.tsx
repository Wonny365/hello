"use client";

import { useState } from "react";
import { useActionPending } from "./ActionForm";

/** 회원 이름을 정확히 입력해야 삭제 버튼이 활성화된다 */
export function ConfirmNameInput({ name, inputClass, buttonClass }: { name: string; inputClass: string; buttonClass: string }) {
  const [value, setValue] = useState("");
  const pending = useActionPending();
  return (
    <>
      <label className="block space-y-1">
        <span className="text-sm font-medium text-slate-700">확인을 위해 회원 이름 &quot;{name}&quot;을(를) 입력하세요</span>
        <input name="confirm_name" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" className={inputClass} />
      </label>
      <button type="submit" disabled={value.trim() !== name || pending} className={`${buttonClass} w-full`}>
        {pending ? "삭제 중…" : "영구 삭제"}
      </button>
    </>
  );
}
