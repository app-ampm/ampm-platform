import { Button, Input, Select, Sheet, Stack } from "@ampm/ui";

import { useAddVendors, type AddVendorsForm, type AddVendorsSheetProps } from "./use-add-vendors";
import { vendorsCount } from "./vendor-options.format";
import { VendorPicker } from "./vendor-picker";

export type { AddVendorsTarget } from "./use-add-vendors";

const SCOPE_MAX = 5000;

/** What they do, what for, and AMPM's words about it for the family. */
function WorkFields({ form }: { readonly form: AddVendorsForm }) {
  const { draft, patch, categories, functions } = form;
  return (
    <>
      <Select
        label="What they do"
        required
        searchable
        value={draft.categoryId}
        options={categories}
        onChange={(categoryId) => patch({ categoryId, vendorIds: [] })}
        placeholder="Choose a kind of work"
        testID="add-vendors-category"
      />
      <Select
        label="What for"
        value={draft.functionId}
        options={functions}
        onChange={(functionId) => patch({ functionId })}
        testID="add-vendors-function"
      />
      <Input
        label="What they would do"
        multiline
        value={draft.scopeText}
        onChangeText={(scopeText) => patch({ scopeText })}
        placeholder="e.g. Photographs of all three days, and an album"
        maxLength={SCOPE_MAX}
        helpText="The family reads this. You can also write it for each vendor later."
        testID="add-vendors-scope"
      />
    </>
  );
}

/**
 * Offer vendors to a wedding (TW-38, AC-08.1 to AC-08.3): one kind of work, for one function or all of it, and as
 * many vendors as are ticked. One that is taken on those days says so and can be ticked all the same.
 *
 *   <AddVendorsSheet wedding={wedding} options={items} target={adding} onClose={close} />
 */
export function AddVendorsSheet(props: AddVendorsSheetProps) {
  const form = useAddVendors(props);
  const count = form.vendorIds.length;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title="Add vendors"
      footer={
        <Button
          fullWidth
          disabled={count === 0}
          loading={form.isPending}
          onPress={form.submit}
          testID="add-vendors-submit"
        >
          {count === 0 ? "Tick a vendor first" : `Add ${vendorsCount(count)}`}
        </Button>
      }
      testID="add-vendors"
    >
      <Stack gap={4}>
        <WorkFields form={form} />
        {form.work ? (
          <VendorPicker
            key={form.work.categoryId}
            categoryId={form.work.categoryId}
            days={form.days}
            offered={form.offered}
            picked={form.draft.vendorIds}
            onTick={form.tick}
          />
        ) : null}
      </Stack>
    </Sheet>
  );
}
