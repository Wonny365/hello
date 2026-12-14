import { PairBoard } from "@/components/PairBoard";
import Link from "next/link";
import { Empty, PageTitle, btn } from "@/components/ui";
import { loadExchange } from "@/lib/exchange";
import { requireTeacher } from "@/lib/session";

export default async function PairsPage() {
  const { sb, myClass } = await requireTeacher();
  if (!myClass?.exchange_id) return <Empty action={<Link href="/teacher" className={btn.primary}>준비하기로 가기</Link>}>짝 학급과 먼저 연결해요.</Empty>;
  const { mine, partner, students, rooms } = await loadExchange(sb, myClass.id);
  return (
    <div>
      <PageTitle hint="왼쪽 우리 반 학생을 누른 뒤 오른쪽 학생을 누르면 짝이 돼요. 끌어다 놓아도 돼요.">짝 배정</PageTitle>
      <PairBoard
        leftName={`${mine?.name ?? "내 학급"} (내 학급)`}
        rightName={partner?.name ?? "짝 학급"}
        left={students.filter((s) => s.class_id === myClass.id)}
        right={students.filter((s) => s.class_id === partner?.id)}
        rooms={rooms.map((r) => ({ id: r.id, a: r.a, b: r.b, messages: r.stat?.total ?? 0 }))}
      />
    </div>
  );
}
