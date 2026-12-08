import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Card, Field, PageTitle, btn, input } from "@/components/ui";
import { enterViewer } from "@/app/actions";

export default async function EnterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <PageTitle>입장 코드</PageTitle>
      <Card>
        <ActionForm action={enterViewer}>
          <p className="text-sm text-slate-600">운영진에게 받은 입장 코드를 입력해 주세요.</p>
          <input type="hidden" name="next" value={next ?? "/calendar"} />
          <Field label="입장 코드">
            <input name="code" required autoComplete="off" className={input} />
          </Field>
          <SubmitButton className={`${btn.primary} w-full`}>입장</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
