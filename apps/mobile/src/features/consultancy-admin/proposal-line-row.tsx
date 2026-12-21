import {
  clientAmount,
  figureText,
  formatAmount,
  internalAmount,
  type HotelProposalLineInput,
  type Money,
} from "@ampm/core";
import { Button, cn, InternalPanel, MoneyText, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

/** The columns the header and the rows share on a wide page. */
export const LINE_COLUMN = {
  count: "w-16",
  each: "w-28",
  total: "md:w-32",
  edit: "w-11",
} as const;

export interface ProposalLineRowProps {
  readonly position: number;
  /** The line as it would be saved. */
  readonly line: HotelProposalLineInput;
  readonly isDisabled: boolean;
  readonly onEdit: () => void;
}

/** "2 × ₹15,000", in the amount's own kind: what the client pays, or what stays with the team. */
function unitsText({ quantity, unitAmount, clientVisible }: HotelProposalLineInput): string {
  const kind = clientVisible ? clientAmount : internalAmount;
  return `${figureText(quantity)} × ${formatAmount(kind(unitAmount.minor, unitAmount.currency))}`;
}

function EditLine({ position, isDisabled, onEdit }: Omit<ProposalLineRowProps, "line">) {
  return (
    <Button
      variant="ghost"
      size="sm"
      icon="edit"
      accessibilityLabel={`Edit line ${position}`}
      disabled={isDisabled}
      onPress={onEdit}
    />
  );
}

/** What it is, over how many at what each where there are no columns for them. */
function LineName({
  line,
  isShort,
}: {
  readonly line: HotelProposalLineInput;
  readonly isShort: boolean;
}) {
  return (
    <Stack gap={0} className="min-w-0 flex-1">
      <Text weight="bold" tone="primary">
        {line.description}
      </Text>
      {isShort ? (
        <Text tone="muted" className="text-sm">
          {unitsText(line)}
        </Text>
      ) : null}
    </Stack>
  );
}

function ClientMoney({
  money,
  isTotal = false,
}: {
  readonly money: Money;
  readonly isTotal?: boolean;
}) {
  return (
    <MoneyText
      amount={clientAmount(money.minor, money.currency)}
      variant="body"
      weight={isTotal ? "extrabold" : "medium"}
      align="right"
      className={isTotal ? LINE_COLUMN.total : LINE_COLUMN.each}
    />
  );
}

/**
 * A line of the proposal as it reads (Admin-Proposal's table): what it is, how many at what each, and
 * what the client pays for it; pressing the pencil opens its fields. A line kept to the team stands in
 * the internal panel, its amounts never drawn as the client's.
 */
export function ProposalLineRow({ line, ...edit }: ProposalLineRowProps) {
  const isWide = useLayoutAt("md");
  const testID = `proposal-line-${edit.position}`;
  if (!line.clientVisible)
    return (
      <InternalPanel testID={testID}>
        <Row gap={3} align="center">
          <LineName line={line} isShort />
          <Text weight="extrabold" tone="primary" className="tabular-nums">
            {formatAmount(internalAmount(line.totalAmount.minor, line.totalAmount.currency))}
          </Text>
          <EditLine {...edit} />
        </Row>
      </InternalPanel>
    );
  return (
    <Row gap={3} align="center" className="min-h-14 border-t border-subtle py-1.5" testID={testID}>
      <LineName line={line} isShort={!isWide} />
      {isWide ? (
        <>
          <Text align="right" className={cn("tabular-nums", LINE_COLUMN.count)}>
            {figureText(line.quantity)}
          </Text>
          <ClientMoney money={line.unitAmount} />
        </>
      ) : null}
      <ClientMoney money={line.totalAmount} isTotal />
      <EditLine {...edit} />
    </Row>
  );
}
