export default function Setup() {
  return (
    <main className="mx-auto max-w-xl space-y-3 px-4 py-16">
      <h1 className="text-2xl font-bold">톡서실 설정이 필요해요</h1>
      <p className="text-slate-600">
        서버 환경 변수 <code>SUPABASE_URL</code>, <code>SUPABASE_PUBLISHABLE_KEY</code>, <code>SUPABASE_SECRET_KEY</code>를 넣고 다시
        배포해 주세요. 자세한 방법은 저장소의 <code>toksesil/README.md</code>에 있어요.
      </p>
    </main>
  );
}
