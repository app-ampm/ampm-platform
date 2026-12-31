import { capitalised, clientAmount, rupeesToMinor } from "@ampm/core";
import { Button, Card, MoneyText, Stack, Text } from "@ampm/ui";

import { taxNote } from "../consultancy/proposal-page.format";
import type { ProposalMainActionProps } from "./proposal-main-action";
import { SendProposalButton } from "./send-proposal-button";

/** What the client pays as it is typed, in the display face; a word in its place until it is an amount. */
function Total({ typed }: { readonly typed: string }) {
  const minor = rupeesToMinor(typed.trim());
  if (minor === null)
    return (
      <Text variant="heading" accessibilityRole="text">
        No total yet
      </Text>
    );
  return (
    <MoneyText
      amount={clientAmount(minor)}
      variant="stat"
      className="font-display-semibold text-5xl md:text-5.5xl"
      testID="proposal-price"
    />
  );
}

/** Sends the draft; what is not saved yet is saved first, so it never goes out as it was. */
function SendStep({ enquiry, proposal, callName, onLeave, editor }: ProposalMainActionProps) {
  if (proposal && !editor.isChanged)
    return (
      <SendProposalButton
        proposal={proposal}
        enquiryId={enquiry.id}
        projectId={enquiry.projectId}
        callName={callName}
        onSent={onLeave}
        className="self-stretch"
      />
    );
  return (
    <Stack gap={2}>
      <Button size="lg" fullWidth disabled>
        {`Send it to ${callName}`}
      </Button>
      <Text className="text-sm">Save it first, then send it.</Text>
    </Stack>
  );
}

export interface ProposalPriceCardProps extends ProposalMainActionProps {
  /** At a desk the send is in the card; on a phone it is at the foot of the page. */
  readonly hasSend: boolean;
}

/**
 * What the client will pay and the button that tells them (AProposalEdit's ivory card), with what sending does: from
 * then on this version can't change.
 */
export function ProposalPriceCard({ hasSend, ...action }: ProposalPriceCardProps) {
  const { proposal, callName, editor } = action;
  // Only what is saved is said of the lines: a half-typed one could yet be the taxes.
  const note =
    proposal && !editor.isChanged
      ? taxNote(proposal.lines.filter((line) => line.clientVisible))
      : null;
  return (
    <Card tone="ivory" className="gap-5 p-5 md:px-9 md:py-8" testID="proposal-price-card">
      <Stack gap={1}>
        <Text weight="bold" tone="primary" className="text-sm">
          {capitalised(`${callName} pays`)}
        </Text>
        <Total typed={editor.draft.totals.clientTotal} />
        {note ? <Text className="text-sm">{`${note}.`}</Text> : null}
      </Stack>
      {hasSend ? <SendStep {...action} /> : null}
      <Text className="text-sm">
        {`After you send it, this version can’t change. If you revise it, ${callName} gets a new one and sees what moved.`}
      </Text>
    </Card>
  );
}
