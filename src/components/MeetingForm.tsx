import { ActionForm, SubmitButton, type ActionResult } from "./ActionForm";
import { Field, btn, input } from "./ui";
import type { Meeting } from "@/lib/data";

export function MeetingForm({
  action,
  defaults,
  submitLabel,
}: {
  action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  defaults: Partial<Meeting>;
  submitLabel: string;
}) {
  return (
    <ActionForm action={action}>
      <Field label="날짜 *">
        <input type="date" name="date" required defaultValue={defaults.date} className={input} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="시간">
          <input type="time" name="start_time" defaultValue={defaults.start_time?.slice(0, 5) ?? ""} className={input} />
        </Field>
        <Field label="제목">
          <input name="title" defaultValue={defaults.title ?? "정모"} className={input} />
        </Field>
      </div>
      <Field label="장소">
        <input name="location" defaultValue={defaults.location ?? ""} placeholder="예: 강남 보드게임카페" className={input} />
      </Field>
      <Field label="메모">
        <textarea name="memo" rows={2} defaultValue={defaults.memo ?? ""} className={input} />
      </Field>
      <p className="text-xs text-slate-500">정모만 등록해 주세요. 번개는 출석으로 인정하지 않아요.</p>
      <SubmitButton className={`${btn.primary} w-full`}>{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
