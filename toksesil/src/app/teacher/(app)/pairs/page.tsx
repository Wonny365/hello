import { PairBoard } from "@/components/PairBoard";
import { Empty, PageTitle } from "@/components/ui";
import { loadExchange } from "@/lib/exchange";
import { requireTeacher } from "@/lib/session";

export default async function PairsPage() {
  const { sb, myClass } = await requireTeacher();
  if (!myClass?.exchange_id) return <Empty>학급 관리에서 짝 학급과 먼저 연결해 주세요.</Empty>;
  const { mine, partner, students, rooms } = await loadExchange(sb, myClass.id);
  return (
    <div>
      <PageTitle>짝 배정</PageTitle>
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
