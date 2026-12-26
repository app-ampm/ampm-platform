import type { ChecklistTemplateItem } from "@ampm/core";
import { Button, Checkbox, Grid, Input, Select, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";

import {
  draftFromItem,
  itemFromDraft,
  templateErrors,
  UNIT_OPTIONS,
  type BeforeUnit,
} from "./checklist-template.edit";

const TITLE_MAX = 160;
const NAME_MAX = 120;
const COUNT_MAX = 6;
const TWO = { base: 2, md: 2, lg: 2 } as const;
const LABELS = { title: "What is checked", count: "How long before" } as const;

export interface TemplateCheckSheetProps {
  /** The line to change, or "new" for one more; null while the sheet is closed. */
  readonly target: ChecklistTemplateItem | "new" | null;
  /** The names of the other lines: no two are the same. */
  readonly others: readonly string[];
  /** Puts it into the working copy; nothing is saved yet. */
  readonly onDone: (item: ChecklistTemplateItem) => void;
  readonly onClose: () => void;
}

function useTemplateCheck({ target, others, onDone }: TemplateCheckSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const item = opened === "new" ? null : opened;
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, item, draftFromItem);
  const checks = useBlockedSave(LABELS, ["title", "count"]);
  const errors = templateErrors(draft, others);
  const submit = (): void => {
    setShowErrors(hasErrors(errors));
    if (!checks.blocked(errors)) onDone(itemFromDraft(draft));
  };
  return { item, draft, patch, errors: showErrors ? errors : null, checks, submit };
}

type Form = ReturnType<typeof useTemplateCheck>;

function BeforeFields({ form: { draft, patch, errors, checks } }: { readonly form: Form }) {
  return (
    <Grid columns={TWO} gap={3}>
      <Input
        label={LABELS.count}
        keyboardType="number-pad"
        value={draft.count}
        onChangeText={(count) => patch({ count })}
        disabled={draft.unit === "none"}
        errorText={errors?.count}
        maxLength={COUNT_MAX}
        ref={checks.fieldRef("count")}
        testID="template-count"
      />
      <Select<BeforeUnit>
        label="Counted in"
        value={draft.unit}
        options={UNIT_OPTIONS}
        onChange={(unit) => patch({ unit })}
        testID="template-unit"
      />
    </Grid>
  );
}

function TemplateFields({ form }: { readonly form: Form }) {
  const { draft, patch, errors, checks } = form;
  return (
    <Stack gap={4}>
      <Input
        label={LABELS.title}
        required
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors?.title}
        maxLength={TITLE_MAX}
        ref={checks.fieldRef("title")}
        testID="template-title"
      />
      <BeforeFields form={form} />
      <Input
        label="Who sees to it, if never one of us"
        placeholder="e.g. Hotel"
        value={draft.ownerName}
        onChangeText={(ownerName) => patch({ ownerName })}
        helpText="Leave it empty to give it to someone on each wedding"
        maxLength={NAME_MAX}
        testID="template-owner"
      />
      <Checkbox
        label="It must be done before going live"
        checked={draft.isRequired}
        onCheckedChange={(isRequired) => patch({ isRequired })}
        testID="template-required"
      />
    </Stack>
  );
}

/**
 * One line of AMPM's checks before a function (Admin-Lists, TW-74, D-404).
 *
 *   <TemplateCheckSheet target={target} others={others} onDone={keep} onClose={close} />
 */
export function TemplateCheckSheet(props: TemplateCheckSheetProps) {
  const form = useTemplateCheck(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={form.item ? "Change the check" : "A check for every function"}
      footer={
        <Button fullWidth onPress={form.submit} testID="template-check-done">
          {form.item ? "Done" : "Add it"}
        </Button>
      }
      testID="template-check-sheet"
    >
      <TemplateFields form={form} />
    </Sheet>
  );
}
