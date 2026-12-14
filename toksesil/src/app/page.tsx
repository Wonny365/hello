import Link from "next/link";
import { redirect } from "next/navigation";
import { NameTag } from "@/components/NameTag";
import { btn } from "@/components/ui";
import { getViewer } from "@/lib/session";

export default async function Home() {
  const v = await getViewer();
  if (v.role === "student") redirect("/talk");
  if (v.role === "teacher") redirect("/teacher");
  return (
    <main className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-12 px-8 py-12 lg:grid-cols-[1fr_1.05fr]">
      <div>
        <h1 className="font-display text-7xl leading-none text-pencil">톡서실</h1>
        <p className="mt-5 max-w-md text-xl leading-relaxed text-ink">
          책 속 인물이 되어
          <br />
          다른 학교 친구와 톡을 주고받아요.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/login" className={`${btn.marker} px-8 py-4 text-lg`}>
            학생 입장하기
          </Link>
          <Link href="/teacher/login" className={`${btn.secondary} px-6 py-4 text-base`}>
            선생님 로그인
          </Link>
        </div>
        <p className="mt-4 text-sm text-ink-soft">학생은 선생님께 받은 입장 쪽지가 있어야 들어올 수 있어요.</p>
      </div>

      {/* 이렇게 써요: 두 인물이 이름표를 달고 톡하는 모습 */}
      <div aria-hidden className="notebook relative rounded-[28px] border border-line p-8">
        <div className="grid grid-cols-2 gap-5">
          <div className="-rotate-2"><NameTag name="잎싹" intro="마당을 나와 꿈을 찾는 암탉" caption="짝 학교 친구의 인물" size="sm" /></div>
          <div className="mt-6 rotate-2"><NameTag name="제제" intro="라임오렌지나무와 이야기하는 아이" caption="내 인물" tone="marker" size="sm" /></div>
        </div>
        <div className="mt-8 space-y-2.5 text-[15px]">
          <p className="w-fit max-w-[78%] rounded-2xl rounded-tl-md bg-white px-4 py-2.5">안녕, 나는 잎싹이야. 너는 왜 나무랑 이야기해?</p>
          <p className="ml-auto w-fit max-w-[78%] rounded-2xl rounded-tr-md bg-marker px-4 py-2.5">밍기뉴는 내 비밀 친구거든! 너는 왜 마당을 나왔어?</p>
          <p className="w-fit max-w-[78%] rounded-2xl rounded-tl-md bg-white px-4 py-2.5">알을 직접 품어 보고 싶었어. 만약 너라면 어떻게 했을 것 같아?</p>
        </div>
      </div>
    </main>
  );
}
