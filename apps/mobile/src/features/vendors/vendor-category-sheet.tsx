import { useCreateVendorCategory, useUpdateVendorCategory } from "@ampm/api-client";
import { vendorCategoryCreateRequest, type VendorCategoryView } from "@ampm/core";
import { Button, Input, Sheet, Stack, Toggle } from "@ampm/ui";

import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { vendorCountWords } from "./vendors.format";

/** A category to change, or "new" to add one. */
export type CategoryTarget = VendorCategoryView | "new";

export interface VendorCategorySheetProps {
  /** Null while the sheet is closed. */
  readonly target: CategoryTarget | null;
  /** How many vendors have it: they get a new name with it. */
  readonly vendorCount: number;
  readonly onClose: () => void;
}

const draftFrom = (target: CategoryTarget | null) =>
  target === null || target === "new"
    ? { name: "", isActive: true }
    : { name: target.name, isActive: target.isActive };

/** The name and the switch, their check and the save. */
function useCategoryForm({ target: given, onClose }: VendorCategorySheetProps) {
  const target = useLast(given);
  const category = target === null || target === "new" ? null : target;
  const create = useCreateVendorCategory();
  const update = useUpdateVendorCategory();
  const send = useSheetChange(onClose);
  const form = useSheetDraft(given !== null, target, draftFrom);
  const checked = vendorCategoryCreateRequest.safeParse({ name: form.draft.name });
  const isPending = create.isPending || update.isPending;
  const submit = (): void => {
    if (given === null || isPending) return;
    if (!checked.success) return form.setShowErrors(true);
    const { name } = checked.data;
    const said = ({ name: saved }: VendorCategoryView) =>
      ({ title: category ? `${saved} is saved` : `${saved} is added`, tone: "success" }) as const;
    if (!category) return send(create, { name }, said);
    send(update, { id: category.id, body: { name, isActive: form.draft.isActive } }, said);
  };
  return {
    category,
    draft: form.draft,
    patch: form.patch,
    error: form.showErrors && !checked.success ? "Give it a name of 2 to 80 letters" : undefined,
    isPending,
    submit,
  };
}

const NAME_HELP = "e.g. Hair and make-up";

/** Who gets the new name with it. */
const renameHelp = (has: number): string =>
  has === 0
    ? NAME_HELP
    : `${vendorCountWords(has)} with the old name ${has === 1 ? "gets" : "get"} the new one`;

/**
 * Add something vendors do, or rename it or stop offering it (TW-93, D-328). The vendors that have it keep it, under
 * its new name.
 *
 *   <VendorCategorySheet target="new" vendorCount={0} onClose={close} />
 */
export function VendorCategorySheet(props: VendorCategorySheetProps) {
  const { category, draft, patch, error, isPending, submit } = useCategoryForm(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={category ? category.name : "Something vendors do"}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="vendor-category-save">
          {category ? "Save" : "Add it"}
        </Button>
      }
      testID="vendor-category-sheet"
    >
      <Stack gap={4}>
        <Input
          label="Name"
          required
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          helpText={category ? renameHelp(props.vendorCount) : NAME_HELP}
          errorText={error}
          testID="vendor-category-name"
        />
        {category ? (
          <Toggle
            label="People can pick it"
            description="Turned off, nobody can pick it for a vendor. Those that have it keep it."
            value={draft.isActive}
            onValueChange={(isActive) => patch({ isActive })}
            testID="vendor-category-active"
          />
        ) : null}
      </Stack>
    </Sheet>
  );
}
