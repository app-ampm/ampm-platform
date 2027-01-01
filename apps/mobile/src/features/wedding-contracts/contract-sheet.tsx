import type { ContractParty } from "@ampm/core";
import { Button, Callout, SegmentedControl, Sheet, Stack, Text } from "@ampm/ui";

import { InternalFields, LinesField, TermFields } from "./contract-fields";
import { PARTY_WORDS } from "./contracts.format";
import { useContractForm, type ContractSheetProps } from "./use-contract-form";

/** Whom a new one can be with, where the writer has more than one to choose from. */
export interface ContractSides {
  readonly parties: readonly ContractParty[];
  readonly onChoose: (party: ContractParty) => void;
}

interface WithFieldProps extends ContractSides {
  readonly party: ContractParty;
}

/** Whose side a new contract is with. Another one begins it afresh: what is asked is not the same. */
function WithField({ party, parties, onChoose }: WithFieldProps) {
  const choose = (value: string): void => {
    const next = parties.find((each) => each === value);
    if (next && next !== party) onChoose(next);
  };
  return (
    <Stack gap={2}>
      <Text variant="label" tone="primary" className="text-md">
        Who it’s with
      </Text>
      <SegmentedControl
        fullWidth
        accessibilityLabel="Who it’s with"
        options={parties.map((value) => ({ value, label: PARTY_WORDS[value].side }))}
        value={party}
        onChange={choose}
        testID="contract-with"
      />
    </Stack>
  );
}

export interface ContractSheetWithSidesProps extends ContractSheetProps {
  /** Left out where who it is with is settled already. */
  readonly sides?: ContractSides;
}

/**
 * Write a contract with the client, a hotel or a vendor, or change one (D-324). Once it is signed its terms can
 * only be read here; what it pays for and the notes still change until it is over.
 *
 *   <ContractSheet wedding={wedding} target="vendor" onClose={close} />
 */
export function ContractSheet({ sides, ...props }: ContractSheetWithSidesProps) {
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
        {isNew && sides && sides.parties.length > 1 ? <WithField party={party} {...sides} /> : null}
        <TermFields form={form} />
        <LinesField form={form} />
        <InternalFields form={form} />
      </Stack>
    </Sheet>
  );
}
