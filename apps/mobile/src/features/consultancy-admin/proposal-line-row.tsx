import type { ReactNode } from "react";
import { View } from "react-native";

import {
  clientAmount,
  figureText,
  formatAmount,
  internalAmount,
  type HotelProposalLineInput,
  type Money,
} from "@ampm/core";
import { Button, Icon, InternalPanel, MoneyText, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

/** The columns the header and the rows share on a wide page. */
export const LINE_COLUMN = {
  count: "w-20",
  each: "w-24",
  total: "w-32",
  seen: "w-28",
  edit: "w-12",
} as const;

export interface ProposalLineRowProps {
  readonly position: number;
  /** The line as it would be saved. */
  readonly line: HotelProposalLineInput;
  /** What says that the client sees it: "Ananya sees it". */
  readonly seenBy: string;
  readonly isDisabled: boolean;
  readonly onEdit: () => void;
}

type EditProps = Pick<ProposalLineRowProps, "position" | "isDisabled" | "onEdit">;

function EditLine({ position, isDisabled, onEdit }: EditProps) {
  return (
    <Button
      variant="link"
      size="sm"
      accessibilityLabel={`Edit line ${position}`}
      disabled={isDisabled}
      onPress={onEdit}
    >
      Edit
    </Button>
  );
}

function ClientMoney({ money }: { readonly money: Money }) {
  return <MoneyText amount={clientAmount(money.minor, money.currency)} variant="body" />;
}

/** The gold tick of a line that goes to the client. */
function Seen() {
  return (
    <Row gap={1.5} align="center">
      <Icon name="check" size="sm" tone="accent" />
      <Text weight="semibold" tone="primary" className="text-sm">
        Yes
      </Text>
    </Row>
  );
}

const LineName = ({ children }: { readonly children: string }) => (
  <Text weight="semibold" tone="primary" className="min-w-0 flex-1 text-md">
    {children}
  </Text>
);

/** A figure of the line under its name, two beside each other: a phone has no room for columns. */
function PhoneFigure({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <View className="w-1/2 gap-0.5 pr-3">
      <Text tone="muted" className="text-sm">
        {name}
      </Text>
      {children}
    </View>
  );
}

function PhoneRow({ line, seenBy, testID, ...edit }: Omit<RowProps, "isDesk">) {
  return (
    <Stack gap={3} className="border-t border-subtle pb-2 pt-4" testID={testID}>
      <LineName>{line.description}</LineName>
      <View className="flex-row flex-wrap gap-y-3">
        <PhoneFigure name="How many">
          <Text className="tabular-nums">{figureText(line.quantity)}</Text>
        </PhoneFigure>
        <PhoneFigure name="Each">
          <ClientMoney money={line.unitAmount} />
        </PhoneFigure>
        <PhoneFigure name="Amount">
          <ClientMoney money={line.totalAmount} />
        </PhoneFigure>
        <PhoneFigure name={seenBy}>
          <Seen />
        </PhoneFigure>
      </View>
      <EditLine {...edit} />
    </Stack>
  );
}

interface RowProps extends EditProps, Pick<ProposalLineRowProps, "line" | "seenBy"> {
  readonly isDesk: boolean;
  readonly testID: string;
}

function WideRow({ line, isDesk, testID, seenBy: _named, ...edit }: RowProps) {
  return (
    <Row gap={3} align="center" className="min-h-18 border-t border-subtle py-2" testID={testID}>
      <LineName>{line.description}</LineName>
      <Text className={`tabular-nums ${LINE_COLUMN.count}`}>{figureText(line.quantity)}</Text>
      <View className={LINE_COLUMN.each}>
        <ClientMoney money={line.unitAmount} />
      </View>
      <View className={LINE_COLUMN.total}>
        <ClientMoney money={line.totalAmount} />
      </View>
      {isDesk ? (
        <View className={LINE_COLUMN.seen}>
          <Seen />
        </View>
      ) : null}
      <View className={LINE_COLUMN.edit}>
        <EditLine {...edit} />
      </View>
    </Row>
  );
}

/** "2 × ₹15,000", an amount that stays with the team. */
const internalUnits = ({ quantity, unitAmount }: HotelProposalLineInput): string =>
  `${figureText(quantity)} × ${formatAmount(internalAmount(unitAmount.minor, unitAmount.currency))}`;

/** A line kept to the team: in the internal panel, its amounts never drawn as the client's. */
function TeamLine({ line, testID, ...edit }: EditProps & Pick<RowProps, "line" | "testID">) {
  const { minor, currency } = line.totalAmount;
  return (
    <InternalPanel className="rounded-md" testID={testID}>
      <Row gap={3} align="center">
        <Stack gap={0} className="min-w-0 flex-1">
          <Text weight="semibold" tone="primary" className="text-md">
            {line.description}
          </Text>
          <Text tone="muted" className="text-sm">
            {internalUnits(line)}
          </Text>
        </Stack>
        <Text weight="semibold" tone="primary" className="tabular-nums">
          {formatAmount(internalAmount(minor, currency))}
        </Text>
        <EditLine {...edit} />
      </Row>
    </InternalPanel>
  );
}

/**
 * A line of the proposal as it reads (AProposalEdit's table): what it is, how many at what each, its amount and that the
 * client sees it; "Edit" opens its fields. A line kept to the team stands in the internal panel instead.
 */
export function ProposalLineRow({ line, seenBy, ...edit }: ProposalLineRowProps) {
  const isWide = useLayoutAt("md");
  const isDesk = useLayoutAt("lg");
  const testID = `proposal-line-${edit.position}`;
  if (!line.clientVisible)
    return (
      <View className="py-1.5">
        <TeamLine line={line} testID={testID} {...edit} />
      </View>
    );
  if (!isWide) return <PhoneRow line={line} seenBy={seenBy} testID={testID} {...edit} />;
  return <WideRow line={line} seenBy={seenBy} isDesk={isDesk} testID={testID} {...edit} />;
}
