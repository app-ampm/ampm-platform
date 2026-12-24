import { Button, Callout, Sheet, Stack } from "@ampm/ui";

import { InternalFields, LinesField, TermFields } from "./contract-fields";
import { PARTY_WORDS } from "./contracts.format";
import { useContractForm, type ContractSheetProps } from "./use-contract-form";

/**
 * Write a contract with the client, a hotel or a vendor, or change one (D-324). Once it is signed its terms can
 * only be read here; what it pays for and the notes still change until it is over.
 *
 *   <ContractSheet wedding={wedding} target="vendor" onClose={close} />
 */
export function ContractSheet(props: ContractSheetProps) {
  const form = useContractForm(props);
  const { party, isNew, isSettled } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isNew ? PARTY_WORDS[party].write : "Change the contract"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="contract-submit">
          {isNew ? "Write it down" : "Save"}
        </Button>
      }
      testID="contract-sheet"
    >
      <Stack gap={4}>
        {isSettled ? (
          <Callout kind="info" title="It’s signed, so its terms are settled">
            To change them, end it and write another.
          </Callout>
        ) : null}
        <TermFields form={form} />
        <LinesField form={form} />
        <InternalFields form={form} />
      </Stack>
    </Sheet>
  );
}
