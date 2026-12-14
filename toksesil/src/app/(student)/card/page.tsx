import { saveCard } from "@/app/actions/talk";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Field, btn, input } from "@/components/ui";
import { characterLabel, requireStudent } from "@/lib/session";

export default async function CardPage() {
  const { sb, userId, student } = await requireStudent();
  const { data: card } = await sb.from("character_cards").select("*").eq("student_id", userId).maybeSingle();
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <div className="mb-6 rounded-3xl bg-gradient-to-br from-amber-100 to-amber-50 p-6">
          <p className="text-sm font-semibold text-amber-700">내가 맡은 인물</p>
          <h1 className="mt-1 text-3xl font-black">{characterLabel(student)}</h1>
          <p className="mt-2 text-slate-700">{student.character_intro || "선생님이 한 줄 소개를 정해 주실 거예요."}</p>
        </div>
        <ActionForm action={saveCard} className="grid grid-cols-2 gap-5">
          <Field label="성격" hint="어떤 사람인가요? 그렇게 생각한 장면은?">
            <textarea name="personality" defaultValue={card?.personality ?? ""} rows={5} maxLength={500} className={input} />
          </Field>
          <Field label="말투" hint="자주 쓰는 말, 말하는 버릇">
            <textarea name="speech" defaultValue={card?.speech ?? ""} rows={5} maxLength={500} className={input} />
          </Field>
          <Field label="처지" hint="어떤 상황에 놓여 있나요? 무엇을 바라고, 무엇이 힘든가요?">
            <textarea name="situation" defaultValue={card?.situation ?? ""} rows={5} maxLength={500} className={input} />
          </Field>
          <Field label="근거 쪽수" hint="예: 12쪽(엄마와 다투는 장면), 35쪽">
            <textarea name="pages" defaultValue={card?.pages ?? ""} rows={5} maxLength={200} className={input} />
          </Field>
          <div className="col-span-2 flex items-center gap-3">
            <SubmitButton className={btn.primary}>저장하기</SubmitButton>
            <span className="text-xs text-slate-500">이 카드는 나와 선생님만 볼 수 있어요. 짝에게는 인물 이름과 한 줄 소개만 보여요.</span>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
