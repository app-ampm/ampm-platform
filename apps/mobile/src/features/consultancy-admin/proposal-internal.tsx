import {
  figureText,
  formatAmount,
  internalAmount,
  type HotelProposalInternalView,
  type Money,
} from "@ampm/core";
import { InternalPanel, Stack, Text } from "@ampm/ui";

import { marginOf } from "./proposal-margin";
import { FigureRow } from "./section-parts";

type ProposalLine = HotelProposalInternalView["lines"][number];

const costText = (money: Money): string =>
  formatAmount(internalAmount(money.minor, money.currency));

/** "Planner's fee, 2 × ₹15,000": internal amounts, so never MoneyText. */
function lineLabel({ description, quantity, unitAmount }: ProposalLine): string {
  if (quantity === 1) return description;
  return `${description}, ${figureText(quantity)} × ${costText(unitAmount)}`;
}

/**
 * What a proposal costs AMPM: our cost, the margin, and the lines kept off the client's copy. It is not
 * drawn at all for a reader without the internal amounts, which the API then leaves out.
 */
export function ProposalInternal({ proposal }: { readonly proposal: HotelProposalInternalView }) {
  const { internalTotal, margin, clientTotal } = proposal;
  const lines = proposal.lines.filter((line) => !line.clientVisible);
  if (!internalTotal && !margin && lines.length === 0) return null;
  const share = internalTotal ? marginOf(clientTotal.minor, internalTotal.minor) : null;
  return (
    <InternalPanel testID={`proposal-internal-${proposal.id}`}>
      {internalTotal ? <FigureRow label="Our cost" value={costText(internalTotal)} /> : null}
      {margin ? (
        <FigureRow
          label={share ? `Our margin, ${share.percent}` : "Our margin"}
          value={costText(margin)}
        />
      ) : null}
      {lines.length > 0 ? (
        <Stack gap={2} className="border-t border-subtle pt-2.5">
          <Text weight="semibold" tone="muted" className="text-sm">
            Not on the client’s copy
          </Text>
          {lines.map((line) => (
            <FigureRow key={line.id} label={lineLabel(line)} value={costText(line.totalAmount)} />
          ))}
        </Stack>
      ) : null}
    </InternalPanel>
  );
}
