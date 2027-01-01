import { capitalised, clientAmount } from "@ampm/core";
import { Button, Grid, MoneyText, Section, Stack, Text } from "@ampm/ui";

import { AmountInput } from "./consultancy-admin.form-widgets";
import { clientLinesTotalMinor, hasValidUntilPassed, type TotalsDraft } from "./proposal-draft";
import { ProposalLines } from "./proposal-lines";
import type { ProposalDraftState } from "./use-proposal-draft";

const REQUIRED_MISSING =
  "Fill in everything marked *, on each line too: what it is, its amount and who sees it.";
const VALID_UNTIL_PASSED =
  "The valid-until day has passed. Enter today or a later day, or leave it blank.";

/**
 * Why the page cannot be saved yet. A passed valid-until day comes first: a revision opens with the last
 * day of the version before it, already filled in, so nothing else says what is wrong (D-264). Otherwise
 * the marks are on the totals and on every line.
 */
function notReadyHint({ validUntil }: TotalsDraft): string {
  return hasValidUntilPassed(validUntil) ? VALID_UNTIL_PASSED : REQUIRED_MISSING;
}

export interface ProposalLinesPartProps {
  readonly draft: ProposalDraftState;
  /** Who pays: "Ananya". */
  readonly callName: string;
  readonly isDisabled: boolean;
  /** Everything needed to save it is there. */
  readonly canSave: boolean;
}

/** What the lines the client sees add up to, a client amount, to check the total against. */
function LinesTotal({ minor }: { readonly minor: number }) {
  return (
    <Stack gap={1.5} testID="proposal-lines-client-total">
      <Text weight="semibold" tone="muted" className="text-sm">
        The lines they see add up to
      </Text>
      <MoneyText amount={clientAmount(minor)} variant="body" weight="semibold" />
    </Stack>
  );
}

/** What the client pays in all, beside what the lines they see add up to. */
function Totals({
  draft,
  canSave,
  payer,
}: Pick<ProposalLinesPartProps, "draft" | "canSave"> & { readonly payer: string }) {
  const linesMinor = clientLinesTotalMinor(draft.lines.items);
  return (
    <Stack gap={3}>
      <Grid columns={{ md: 2, lg: 2 }} gap={6}>
        <AmountInput
          label={`${payer} in total`}
          field="client total"
          required
          testID="proposal-client-total"
          value={draft.totals.clientTotal}
          onChangeText={(clientTotal) => draft.setTotal({ clientTotal })}
        />
        {linesMinor === null ? null : <LinesTotal minor={linesMinor} />}
      </Grid>
      {canSave ? null : (
        <Text tone="muted" className="text-sm">
          {notReadyHint(draft.totals)}
        </Text>
      )}
    </Stack>
  );
}

/**
 * What the proposal is made of (AProposalEdit's "Lines"): each line as it will cost, a new one a press away, and the
 * total under them. The lines are optional; the total is what the client pays.
 */
export function ProposalLinesPart({
  draft,
  callName,
  isDisabled,
  canSave,
}: ProposalLinesPartProps) {
  const payer = capitalised(`${callName} pays`);
  return (
    <Section
      title="Lines"
      trailing={
        <Button variant="link" size="sm" disabled={isDisabled} onPress={draft.lines.add}>
          Add a line
        </Button>
      }
    >
      <Stack gap={8}>
        <ProposalLines
          lines={draft.lines}
          payer={payer}
          callName={callName}
          isDisabled={isDisabled}
        />
        <Totals draft={draft} canSave={canSave} payer={payer} />
      </Stack>
    </Section>
  );
}
