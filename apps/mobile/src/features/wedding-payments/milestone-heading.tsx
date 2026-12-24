import { clientAmount, type PaymentMilestone } from "@ampm/core";
import { Button, Card, MoneyText, Row, Stack, StatusChip, Text, type IconName } from "@ampm/ui";
import { View } from "react-native";

import type { MilestoneAsk, MilestoneRights } from "./milestone-steps";
import { milestoneChip, milestoneStanding, THE_REST } from "./payments.format";

/** What one of the page's buttons opens. */
export type MilestoneOpening = "edit" | "invoice" | "receive" | MilestoneAsk;

export interface MilestoneHeadingProps {
  readonly milestone: PaymentMilestone;
  /** Which one it is, in the order they fall due. */
  readonly place: string;
  readonly rights: MilestoneRights;
  readonly onOpen: (opening: MilestoneOpening) => void;
}

interface Action {
  readonly opening: MilestoneOpening;
  readonly label: string;
  readonly icon?: IconName | undefined;
  readonly look: "primary" | "secondary" | "ghost";
}

/** Every step there is: what comes next leads, and letting it go or taking it off comes last. */
const ACTIONS: readonly Action[] = [
  { opening: "send", label: "Send the invoice", icon: "send", look: "primary" },
  { opening: "invoice", label: "Write down its invoice", icon: "receipt", look: "primary" },
  { opening: "receive", label: "Write down a payment", icon: "rupee", look: "secondary" },
  { opening: "remind", label: "Remind the family", icon: "bell", look: "secondary" },
  { opening: "restore", label: "Take it up again", icon: "undo", look: "secondary" },
  { opening: "edit", label: "Edit", icon: "edit", look: "secondary" },
  { opening: "waive", label: "Let it go", look: "ghost" },
  { opening: "remove", label: "Take it off", look: "ghost" },
];

/** The steps this person has now. Once the family has the invoice, their payment is what comes next. */
function actionsOf(
  { status }: PaymentMilestone,
  { asks, canEdit, canReceive, canWriteInvoice }: MilestoneRights,
): readonly Action[] {
  const isOpen = (opening: MilestoneOpening): boolean => {
    if (opening === "edit") return canEdit;
    if (opening === "invoice") return canWriteInvoice && status === "pending";
    if (opening === "receive") return canReceive && status !== "paid";
    return asks.includes(opening);
  };
  return ACTIONS.filter(({ opening }) => isOpen(opening)).map((action) =>
    action.opening === "receive" && status === "invoiced" ? { ...action, look: "primary" } : action,
  );
}

interface ActionsProps extends Pick<MilestoneHeadingProps, "onOpen"> {
  readonly actions: readonly Action[];
}

function Actions({ actions, onOpen }: ActionsProps) {
  if (actions.length === 0) return null;
  return (
    <Row gap={2.5} wrap>
      {actions.map(({ opening, label, icon, look }) => (
        <Button
          key={opening}
          variant={look}
          icon={icon}
          onPress={() => onOpen(opening)}
          testID={`milestone-${opening}`}
        >
          {label}
        </Button>
      ))}
    </Row>
  );
}

/**
 * One part of what a client pays, on a paper card (TW-82, D-325): what it is for, how much, where it stands, and
 * what this person may do about it.
 *
 *   <MilestoneHeading milestone={milestone} place="Milestone 3 of 5" rights={rights} onOpen={setOpening} />
 */
export function MilestoneHeading({ milestone, place, rights, onOpen }: MilestoneHeadingProps) {
  const now = new Date();
  const { name, amount } = milestone;
  return (
    <Card
      tone="paper"
      className="gap-4 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:py-6"
      testID="milestone-heading"
    >
      <Stack gap={1.5}>
        <Text weight="semibold" tone="muted">
          {place}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {name}
        </Text>
        <Row gap={3} align="center" wrap>
          {amount ? (
            <MoneyText amount={clientAmount(amount.minor)} variant="title" />
          ) : (
            <Text variant="title" accessibilityRole="text">
              {THE_REST}
            </Text>
          )}
          <View>
            <StatusChip {...milestoneChip(milestone, now)} testID="milestone-status" />
          </View>
        </Row>
      </Stack>
      <Text>{milestoneStanding(milestone, now)}</Text>
      <Actions actions={actionsOf(milestone, rights)} onOpen={onOpen} />
    </Card>
  );
}
