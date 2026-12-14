import { saveCard } from "@/app/actions/talk";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { NameTag } from "@/components/NameTag";
import { btn, input } from "@/components/ui";
import { characterLabel, requireStudent } from "@/lib/session";

const FIELDS = [
  { name: "personality", label: "성격", hint: "어떤 사람인가요? 그렇게 생각한 장면도 함께 적어요.", rows: 5, max: 500 },
  { name: "speech", label: "말투", hint: "자주 쓰는 말, 말하는 버릇을 적어요.", rows: 5, max: 500 },
  { name: "situation", label: "처지", hint: "어떤 상황에 있나요? 무엇을 바라고, 무엇이 힘든가요?", rows: 5, max: 500 },
  { name: "pages", label: "근거 쪽수", hint: "예: 12쪽(엄마와 다투는 장면), 35쪽", rows: 5, max: 200 },
] as const;

export default async function CardPage() {
  const { sb, userId, student } = await requireStudent();
  const { data: card } = await sb.from("character_cards").select("*").eq("student_id", userId).maybeSingle();
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto grid max-w-6xl grid-cols-[18rem_1fr] gap-10 px-8 py-10">
        <div>
          <div className="sticky top-0">
            <NameTag caption="내가 맡은 인물" name={characterLabel(student)} intro={student.character_intro || "선생님이 한 줄 소개를 정해 주실 거예요."} tone="marker" size="lg" />
            <p className="mt-4 text-sm leading-relaxed text-ink-soft">
              이 카드는 나와 선생님만 볼 수 있어요. 짝에게는 인물 이름과 한 줄 소개만 보여요.
            </p>
          </div>
        </div>
        <div>
          <h1 className="font-display text-4xl">내 인물 카드</h1>
          <p className="mt-2 text-ink-soft">책을 다시 펼쳐 보며 채워요. 톡을 쓰다가 막히면 여기를 보면 돼요.</p>
          <ActionForm action={saveCard} className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6">
            {FIELDS.map((f) => (
              <label key={f.name} className="block">
                <span className="font-display text-2xl">{f.label}</span>
                <span className="mb-2 mt-0.5 block text-sm text-ink-soft">{f.hint}</span>
                <textarea name={f.name} defaultValue={card?.[f.name] ?? ""} rows={f.rows} maxLength={f.max} className={`${input} leading-relaxed`} />
              </label>
            ))}
            <div className="col-span-2">
              <SubmitButton className={`${btn.primary} px-8 py-3 text-base`}>카드 저장하기</SubmitButton>
            </div>
          </ActionForm>
        </div>
      </div>
    </div>
  );
}
