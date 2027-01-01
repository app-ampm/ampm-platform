import { clientAmount, type HotelProposalInternalView } from "@ampm/core";
import { MoneyText, Row, Stack, Text } from "@ampm/ui";

import { lineUnits, taxNote } from "../consultancy/proposal-page.format";
import { rateItemLabel } from "./consultancy-admin.form";

type ProposalLine = HotelProposalInternalView["lines"][number];

export interface ProposalLinesTableProps {
  readonly proposal: Pick<HotelProposalInternalView, "lines" | "clientTotal">;
  /** Over the amounts: "Ananya pays". */
  readonly payer: string;
}

/** The total with what its lines say of the taxes: "Total before taxes". */
function totalLabel(lines: readonly ProposalLine[]): string {
  const note = taxNote(lines);
  return note ? `Total ${note.toLowerCase()}` : "Total";
}

function LineRow({ line }: { readonly line: ProposalLine }) {
  const units = [rateItemLabel(line.itemType), lineUnits(line)].filter(Boolean).join(", ");
  return (
    <Row gap={3} align="center" className="min-h-16 border-t border-subtle py-2.5">
      <Stack gap={0} className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {line.description}
        </Text>
        <Text tone="muted" className="text-sm">
          {units}
        </Text>
      </Stack>
      <MoneyText
        amount={clientAmount(line.totalAmount.minor, line.totalAmount.currency)}
        variant="body"
        weight="semibold"
      />
    </Row>
  );
}

/**
 * What the client pays, line by line, over the total ("Proposal, draft 1"). Only the
 * lines the client sees: client amounts, so `MoneyText`. What it costs AMPM stands apart, in an
 * `InternalPanel` (`ProposalInternal`).
 */
export function ProposalLinesTable({ proposal, payer }: ProposalLinesTableProps) {
  const lines = proposal.lines.filter((line) => line.clientVisible);
  const { minor, currency } = proposal.clientTotal;
  return (
    <Stack gap={0}>
      <Row gap={3} justify="between" className="pb-2">
        <Text weight="semibold" tone="muted" className="text-sm">
          {lines.length > 0 ? "Line" : ""}
        </Text>
        <Text weight="semibold" tone="muted" className="text-sm">
          {payer}
        </Text>
      </Row>
      {lines.map((line) => (
        <LineRow key={line.id} line={line} />
      ))}
      <Row gap={3} align="center" className="min-h-16 border-y border-strong py-2.5">
        <Text weight="semibold" tone="primary" className="min-w-0 flex-1 text-md">
          {totalLabel(lines)}
        </Text>
        <MoneyText amount={clientAmount(minor, currency)} variant="heading" />
      </Row>
    </Stack>
  );
}
