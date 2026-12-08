"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <p className="font-semibold">문제가 생겼습니다.</p>
      <p className="mt-1 break-all">{error.message}</p>
      <button onClick={reset} className="mt-3 rounded-lg bg-white px-3 py-1.5 ring-1 ring-red-200">
        다시 시도
      </button>
    </div>
  );
}
