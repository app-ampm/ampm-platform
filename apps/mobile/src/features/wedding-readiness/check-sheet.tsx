import { Button, Checkbox, Input, Select, Sheet, Stack } from "@ampm/ui";

import { MomentFields } from "@/features/wedding-day/moment-fields";

import { CHECK_LABELS as LABELS, SOMEBODY_ELSE } from "./check-form";
import { useCheckForm, type CheckForm, type CheckSheetProps } from "./use-check-form";

const TITLE_MAX = 160;
const NAME_MAX = 120;
const SEARCH_FROM = 8;

function OwnerFields({ form }: { readonly form: CheckForm }) {
  const { draft, patch, owners, errors, fieldRef } = form;
  return (
    <>
      <Select
        label="Who sees to it"
        value={draft.owner}
        options={owners}
        onChange={(owner) => patch({ owner })}
        searchable={owners.length > SEARCH_FROM}
        searchLabel="Find a person"
        testID="check-owner"
      />
      {draft.owner === SOMEBODY_ELSE ? (
        <Input
          label={LABELS.ownerName}
          required
          placeholder="e.g. The hotel’s banquet manager"
          value={draft.ownerName}
          onChangeText={(ownerName) => patch({ ownerName })}
          errorText={errors.ownerName}
          maxLength={NAME_MAX}
          ref={fieldRef("ownerName")}
          testID="check-owner-name"
        />
      ) : null}
    </>
  );
}

function CheckFields({ form, isHeld }: { readonly form: CheckForm; readonly isHeld: boolean }) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <Stack gap={4}>
      <Input
        label={LABELS.title}
        required
        placeholder="e.g. Sound check with the DJ"
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="check-title"
      />
      <OwnerFields form={form} />
      <MomentFields
        label={LABELS.day}
        moment={draft}
        onChange={patch}
        errors={errors}
        fieldRef={fieldRef}
        testID="check"
      />
      <Checkbox
        label="It must be done before going live"
        description={isHeld ? "Only a Super Admin can change this" : undefined}
        checked={draft.isRequired}
        disabled={isHeld}
        onCheckedChange={(isRequired) => patch({ isRequired })}
        testID="check-required"
      />
    </Stack>
  );
}

/**
 * One check before a function: what is checked, who sees to it and by when (TW-74, D-401).
 *
 *   <CheckSheet projectId={projectId} people={people} canLetGo={false} target={target} onClose={close} />
 */
export function CheckSheet(props: CheckSheetProps & { readonly canLetGo: boolean }) {
  const form = useCheckForm(props);
  const { check, functionName, isPending, submit } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={check ? "Change the check" : `A check before the ${functionName}`}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="check-save">
          {check ? "Save" : "Add it"}
        </Button>
      }
      testID="check-sheet"
    >
      {/* Only a Super Admin makes a required check one that holds nothing up (D-401). */}
      <CheckFields form={form} isHeld={check?.isRequired === true && !props.canLetGo} />
    </Sheet>
  );
}
