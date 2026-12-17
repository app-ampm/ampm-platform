import { Button, Callout, Sheet, Stack } from "@ampm/ui";

import { PlanIdentityFields, PlanTermsFields, PlanTermsVersionFields } from "./plan-form-fields";
import { PlanModulePicker } from "./plan-module-picker";
import { usePlanForm, type PlanFormTarget } from "./use-plan-form";

export interface PlanFormSheetProps {
  readonly target: PlanFormTarget | null;
  readonly onClose: () => void;
}

/**
 * Create a plan or edit one (TW-92, `crm.plans.create` / `crm.plans.update`, Super Admin). A new plan
 * is saved as a draft and goes on sale only when published from its detail; an edit to a plan on sale
 * shows on the public page and the client's plan list at once. The server is the gate.
 *
 *   <PlanFormSheet target={{ kind: "new" }} onClose={close} />
 */
export function PlanFormSheet({ target, onClose }: PlanFormSheetProps) {
  const form = usePlanForm(target, onClose);
  const isNew = target?.kind !== "edit";
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={isNew ? "New plan" : `Edit ${target.plan.name}`}
      size="full"
      testID="plan-form"
      footer={
        <Button
          fullWidth
          loading={form.isSubmitting}
          disabled={!form.canSubmit}
          onPress={form.submit}
          testID="plan-form-submit"
        >
          {isNew ? "Create draft" : "Save changes"}
        </Button>
      }
    >
      <Stack gap={4}>
        {form.errorText ? <Callout kind="danger" title={form.errorText} blur={false} /> : null}
        <PlanIdentityFields form={form} isNew={isNew} />
        <PlanTermsFields form={form} />
        <PlanTermsVersionFields form={form} />
        <PlanModulePicker
          modules={form.draft.modules}
          onChange={(modules) => form.update("modules", modules)}
        />
      </Stack>
    </Sheet>
  );
}
