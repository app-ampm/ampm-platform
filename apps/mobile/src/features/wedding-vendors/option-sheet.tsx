import { Button, Checkbox, Input, Select, Sheet, Stack } from "@ampm/ui";

import { useOptionForm, type OptionForm, type OptionSheetProps } from "./use-option-form";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";

const SCOPE_MAX = 5000;
const NOTES_MAX = 10_000;

/** What it is for and what it would do, while each can still change. */
function WorkFields({ form, wedding, option }: OptionSheetProps & { readonly form: OptionForm }) {
  const { canEditWork, canEditFunction } = useVendorOptionPermissions(wedding).rightsOn(option);
  const { draft, patch, functions, scopeError } = form;
  return (
    <>
      {canEditFunction ? (
        <Select
          label="What for"
          value={draft.functionId}
          options={functions}
          onChange={(functionId) => patch({ functionId })}
          testID="option-function"
        />
      ) : null}
      {canEditWork ? (
        <Input
          label="What they would do"
          multiline
          value={draft.scopeText}
          onChangeText={(scopeText) => patch({ scopeText })}
          placeholder="e.g. Photographs of all three days, and an album"
          maxLength={SCOPE_MAX}
          helpText="The family reads this"
          errorText={scopeError}
          testID="option-scope"
        />
      ) : null}
      {canEditWork ? (
        <Checkbox
          label="Our pick"
          description="The family is told it’s the one we would choose. One for each kind of work."
          checked={draft.isPick}
          onCheckedChange={(isPick) => patch({ isPick })}
          testID="option-is-pick"
        />
      ) : null}
    </>
  );
}

/**
 * Change what a vendor would do for the wedding, whether AMPM would choose it, and the team's own note on it (D-330,
 * D-332). What it is for is fixed once the family has seen it, and the rest of it once they have chosen it.
 *
 *   <OptionSheet wedding={wedding} option={option} isOpen={isEditing} onClose={close} />
 */
export function OptionSheet(props: OptionSheetProps) {
  const { option, isOpen, onClose } = props;
  const form = useOptionForm(props);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={`Change ${option.vendor.name}`}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="option-submit">
          Save
        </Button>
      }
      testID="option-sheet"
    >
      <Stack gap={4}>
        <WorkFields {...props} form={form} />
        <Input
          label="Notes for the team"
          multiline
          value={form.draft.internalNotes}
          onChangeText={(internalNotes) => form.patch({ internalNotes })}
          placeholder="e.g. Ask for the album price before sending"
          maxLength={NOTES_MAX}
          helpText="Never shown to the family"
          testID="option-notes"
        />
      </Stack>
    </Sheet>
  );
}
