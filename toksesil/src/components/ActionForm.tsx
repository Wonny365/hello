"use client";

import { createContext, startTransition, useActionState, useContext, type ReactNode } from "react";

export type ActionResult = { error?: string; ok?: string } | undefined;
type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

const PendingContext = createContext(false);
export const useActionPending = () => useContext(PendingContext);

/**
 * 서버 액션을 실행하고 실패 메시지를 폼 안에 보여준다.
 * <form action>을 쓰면 React가 제출 후 입력값을 비우므로, 오류가 나도 입력이 남도록 onSubmit으로 직접 실행한다.
 */
export function ActionForm({
  action,
  children,
  className = "space-y-4",
  confirm,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  confirm?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}

export function SubmitButton({ children, className }: { children: ReactNode; className: string }) {
  const pending = useActionPending();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? "처리 중…" : children}
    </button>
  );
}
