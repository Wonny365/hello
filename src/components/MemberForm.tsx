import { ActionForm, SubmitButton, type ActionResult } from "./ActionForm";
import { Field, btn, input } from "./ui";

export function MemberForm({
  action,
  defaults,
  submitLabel,
}: {
  action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  defaults: { name?: string; nickname?: string | null; joined_at?: string; phone?: string | null; memo?: string | null };
  submitLabel: string;
}) {
  return (
    <ActionForm action={action}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="이름 *">
          <input name="name" required defaultValue={defaults.name} className={input} />
        </Field>
        <Field label="닉네임">
          <input name="nickname" defaultValue={defaults.nickname ?? ""} className={input} />
        </Field>
      </div>
      <Field label="가입일 *" hint="가입한 달은 참석 의무가 없고, 다음 달부터 판정해요.">
        <input type="date" name="joined_at" required defaultValue={defaults.joined_at} className={input} />
      </Field>
      <Field label="연락처" hint="🔒 관리자만 볼 수 있어요.">
        <input name="phone" type="tel" defaultValue={defaults.phone ?? ""} className={input} />
      </Field>
      <Field label="메모" hint="🔒 관리자만 볼 수 있어요.">
        <textarea name="memo" rows={2} defaultValue={defaults.memo ?? ""} className={input} />
      </Field>
      <SubmitButton className={`${btn.primary} w-full`}>{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
