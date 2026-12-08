import { supabaseEnv } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default function Setup() {
  if (supabaseEnv()) redirect("/calendar");
  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
      <h1 className="text-lg font-bold">Supabase 연결이 필요합니다</h1>
      <p>
        환경 변수 <code>SUPABASE_URL</code>과 <code>SUPABASE_PUBLISHABLE_KEY</code>를 설정한 뒤 다시 실행해 주세요.
      </p>
      <p>자세한 순서는 저장소의 README를 참고하세요.</p>
    </div>
  );
}
