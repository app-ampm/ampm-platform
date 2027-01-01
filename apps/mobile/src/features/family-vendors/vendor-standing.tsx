import { Callout, Stack, Text } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { StatusMark } from "@/components/status-mark";

import { answerLine, standingChip } from "./family-vendors.format";
import type { Offer } from "./family-works";

export interface VendorStandingProps {
  readonly offer: Offer;
  /** Whom they chose for the same work, while this one can still be answered. */
  readonly otherChosen: string | undefined;
}

/**
 * Over a vendor's page, where they stand with the family: that they are booked, who said what of them and when, and that
 * somebody else is chosen for the same work. Nothing while there is only a question to answer.
 *
 *   <VendorStanding offer={offer} otherChosen={undefined} />
 */
export function VendorStanding({ offer: { option }, otherChosen }: VendorStandingProps) {
  const line = answerLine(option, useReaderId(), new Date());
  const comment = option.answer?.comment;
  // The line says the rest: that it is on their shortlist, or that they said no.
  const isSaid = option.standing === "open" || option.standing === "declined";
  if (isSaid && !line && !otherChosen) return null;
  return (
    <Stack gap={2}>
      {isSaid ? null : <StatusMark {...standingChip(option)} testID="vendor-standing" />}
      {line ? (
        <Text className="text-md" testID="vendor-answer">
          {comment ? `${line} “${comment}”` : line}
        </Text>
      ) : null}
      {otherChosen ? (
        <Callout
          kind="info"
          title={`You chose ${otherChosen} for this`}
          testID="vendor-other-chosen"
        >
          A yes here would be for both. Write to us if you’d like to change.
        </Callout>
      ) : null}
    </Stack>
  );
}
