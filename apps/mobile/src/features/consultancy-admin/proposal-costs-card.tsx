import { capitalised, clientAmount } from "@ampm/core";
import { Button, MoneyText, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { AmountInput } from "./consultancy-admin.form-widgets";
import {
  clientLinesTotalMinor,
  hasValidUntilPassed,
  type LineDraft,
  type TotalsDraft,
} from "./proposal-draft";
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

export interface ProposalCostsCardProps {
  readonly draft: ProposalDraftState;
  /** Who pays: "Ananya". */
  readonly callName: string;
  readonly isDisabled: boolean;
  /** Everything needed to save it is there. */
  readonly canSave: boolean;
}

/** What the lines the client sees add up to, a client amount, to check the total against. */
function LinesTotal({ lines }: { readonly lines: readonly LineDraft[] }) {
  const minor = clientLinesTotalMinor(lines);
  if (minor === null) return null;
  return (
    <Row
      gap={3}
      justify="between"
      align="center"
      className="min-h-9"
      testID="proposal-lines-client-total"
    >
      <Text weight="semibold" tone="muted" className="min-w-0 flex-1">
        The lines they see add up to
      </Text>
      <MoneyText amount={clientAmount(minor)} variant="body" weight="extrabold" />
    </Row>
  );
}

type TotalsProps = Pick<ProposalCostsCardProps, "draft" | "canSave"> & { readonly payer: string };

/** What the client pays in all, under what the lines they see add up to. */
function Totals({ draft, canSave, payer }: TotalsProps) {
  return (
    <Stack gap={2} className="border-t border-subtle pt-3.5">
      <LinesTotal lines={draft.lines.items} />
      <AmountInput
        label={`${payer} in total`}
        field="client total"
        required
        testID="proposal-client-total"
        value={draft.totals.clientTotal}
        onChangeText={(clientTotal) => draft.setTotal({ clientTotal })}
        placeholder="0"
      />
      {canSave ? null : (
        <Text tone="muted" className="text-sm">
          {notReadyHint(draft.totals)}
        </Text>
      )}
    </Stack>
  );
}

/**
 * What the proposal costs the client (Admin-Proposal's "What it costs"): its lines,
 * what they add up to, and the total. The lines are optional; the total is what the client pays.
 */
export function ProposalCostsCard({
  draft,
  callName,
  isDisabled,
  canSave,
}: ProposalCostsCardProps) {
  const payer = capitalised(`${callName} pays`);
  return (
    <Panel title="What it costs">
      <ProposalLines lines={draft.lines} payer={payer} isDisabled={isDisabled} />
      <Button
        variant="secondary"
        size="sm"
        icon="plus"
        disabled={isDisabled}
        onPress={draft.lines.add}
      >
        Add a line
      </Button>
      <Totals draft={draft} canSave={canSave} payer={payer} />
    </Panel>
  );
}
