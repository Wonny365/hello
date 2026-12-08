import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-10 text-center text-sm text-slate-600">
      <p>찾는 화면이 없습니다. 삭제되었을 수 있어요.</p>
      <Link href="/calendar" className="mt-3 inline-block text-indigo-600 underline">
        달력으로
      </Link>
    </div>
  );
}
