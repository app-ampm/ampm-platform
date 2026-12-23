import type { ReferenceChange } from "@ampm/api-client";
import { vendorCategoryCreateRequest } from "@ampm/core";
import { Button, Input, Sheet, Stack, Toggle } from "@ampm/ui";

import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

/** One choice of a list people pick from: what it is called, and whether it can still be picked. */
export interface Choice {
  readonly id: string;
  readonly name: string;
  readonly isActive: boolean;
}

/** A choice to change, or "new" to add one. */
export type ChoiceTarget<T extends Choice = Choice> = T | "new";

/** One of the list's two writes: only what the sheet uses of it, so that any list's hook fits. */
interface Write<Given> {
  readonly mutateAsync: (given: Given) => Promise<Choice>;
  readonly isPending: boolean;
}

export interface ChoiceSheetProps {
  /** Null while the sheet is closed. */
  readonly target: ChoiceTarget | null;
  readonly onClose: () => void;
  readonly create: Write<{ name: string }>;
  readonly update: Write<ReferenceChange<{ name: string; isActive: boolean }>>;
  /** Over the sheet that adds one, e.g. "A kind of function". */
  readonly newTitle: string;
  /** Under the name: an example for a new one, or who gets the new name with it. */
  readonly nameHelp: string;
  /** What happens once it can no longer be picked. */
  readonly offHelp: string;
  /** The parts are `<testID>-name`, `-active` and `-save`. */
  readonly testID: string;
}

const draftFrom = (target: ChoiceTarget | null) =>
  target === null || target === "new"
    ? { name: "", isActive: true }
    : { name: target.name, isActive: target.isActive };

/** The name and the switch, their check and the save. */
function useChoiceForm({ target: given, onClose, create, update }: ChoiceSheetProps) {
  const target = useLast(given);
  const choice = target === null || target === "new" ? null : target;
  const send = useSheetChange(onClose);
  const form = useSheetDraft(given !== null, target, draftFrom);
  // Every list's names follow the same rule, whichever list this is.
  const checked = vendorCategoryCreateRequest.safeParse({ name: form.draft.name });
  const isPending = create.isPending || update.isPending;
  const submit = (): void => {
    if (given === null || isPending) return;
    if (!checked.success) return form.setShowErrors(true);
    const { name } = checked.data;
    const said = ({ name: saved }: Choice) =>
      ({ title: choice ? `${saved} is saved` : `${saved} is added`, tone: "success" }) as const;
    if (!choice) return send(create, { name }, said);
    send(update, { id: choice.id, body: { name, isActive: form.draft.isActive } }, said);
  };
  return {
    choice,
    draft: form.draft,
    patch: form.patch,
    error: form.showErrors && !checked.success ? "Give it a name of 2 to 80 letters" : undefined,
    isPending,
    submit,
  };
}

/**
 * Add a choice to a list people pick from, or rename it or stop offering it (TW-93). What has it keeps it, under its
 * new name.
 *
 *   <ChoiceSheet target={target} create={create} update={update} newTitle="A kind of function" … />
 */
export function ChoiceSheet(props: ChoiceSheetProps) {
  const { target, onClose, newTitle, nameHelp, offHelp, testID } = props;
  const { choice, draft, patch, error, isPending, submit } = useChoiceForm(props);
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={choice ? choice.name : newTitle}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID={`${testID}-save`}>
          {choice ? "Save" : "Add it"}
        </Button>
      }
      testID={`${testID}-sheet`}
    >
      <Stack gap={4}>
        <Input
          label="Name"
          required
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          helpText={nameHelp}
          errorText={error}
          testID={`${testID}-name`}
        />
        {choice ? (
          <Toggle
            label="People can pick it"
            description={offHelp}
            value={draft.isActive}
            onValueChange={(isActive) => patch({ isActive })}
            testID={`${testID}-active`}
          />
        ) : null}
      </Stack>
    </Sheet>
  );
}
