import { formatDay, type PaymentMilestone } from "@ampm/core";
import { Button, Row, Section, Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { priceText } from "@/features/wedding-budget/budget.format";

import type { MilestoneAsk, MilestoneRights } from "./milestone-steps";
import { invoiceStep, milestoneStanding, owedOn, THE_REST } from "./payments.format";

/** What one of the page's buttons opens. */
export type MilestoneOpening = "edit" | "invoice" | "receive" | MilestoneAsk;

export interface StepsProps {
  readonly milestone: PaymentMilestone;
  readonly rights: MilestoneRights;
  readonly onOpen: (opening: MilestoneOpening) => void;
}

interface Step {
  readonly opening: MilestoneOpening;
  readonly label: string;
}

/** What may come next, at the top of the page. The last of them there leads. */
const LEADING: readonly Step[] = [
  { opening: "edit", label: "Edit" },
  { opening: "restore", label: "Take it up again" },
  { opening: "remind", label: "Remind the family" },
  { opening: "receive", label: "Write down a payment" },
  { opening: "invoice", label: "Write down its invoice" },
  { opening: "send", label: "Send the invoice" },
];

/** What ends it, under the facts. */
const ENDING: readonly Step[] = [
  { opening: "waive", label: "Let it go" },
  { opening: "remove", label: "Take it off" },
];

const isOpen =
  ({ status }: PaymentMilestone, rights: MilestoneRights) =>
  ({ opening }: Step): boolean => {
    if (opening === "edit") return rights.canEdit;
    if (opening === "invoice") return rights.canWriteInvoice && status === "pending";
    if (opening === "receive") return rights.canReceive && status !== "paid";
    return rights.asks.includes(opening);
  };

/** The one step that comes next, in gold: its invoice, and once the family has that, their payment. */
const leads = ({ opening }: Step, { status }: PaymentMilestone): boolean =>
  opening === "send" || opening === "invoice" || (opening === "receive" && status === "invoiced");

/**
 * What can be done with a part the client pays, at the top of its page: at most one of them gold.
 *
 *   <WeddingHead … actions={<MilestoneActions milestone={milestone} rights={rights} onOpen={open} />} />
 */
export function MilestoneActions({ milestone, rights, onOpen }: StepsProps) {
  return LEADING.filter(isOpen(milestone, rights)).map((step) => (
    <Button
      key={step.opening}
      variant={leads(step, milestone) ? "primary" : "secondary"}
      onPress={() => onOpen(step.opening)}
      testID={`milestone-${step.opening}`}
    >
      {step.label}
    </Button>
  ));
}

function factsOf(milestone: PaymentMilestone, place: string): readonly FactRow[] {
  const { amount, dueDate, received } = milestone;
  const now = new Date();
  const owed = owedOn(milestone);
  const isPartPaid = received.minor > 0 && owed !== null && owed.minor > 0;
  const items: readonly (FactRow | null)[] = [
    {
      key: "standing",
      label: "Where it stands",
      value: invoiceStep(milestone, now).label,
      detail: milestoneStanding(milestone, now),
    },
    { key: "amount", label: "Amount", value: amount ? priceText(amount) : THE_REST },
    isPartPaid ? { key: "owed", label: "Still owed", value: priceText(owed) } : null,
    { key: "due", label: "Due", value: dueDate ? formatDay(dueDate) : "No day yet" },
    { key: "place", label: "Which one", value: place },
  ];
  return items.filter((item) => item !== null);
}

export interface MilestoneHeadingProps extends StepsProps {
  /** Which one it is, in the order they fall due. */
  readonly place: string;
}

/**
 * One part of what a client pays, under the amount that heads its page (TW-82, D-325): what it is for, where it stands,
 * by when it is due, and the ways to end it.
 *
 *   <MilestoneHeading milestone={milestone} place="Milestone 3 of 5" rights={rights} onOpen={setOpening} />
 */
export function MilestoneHeading({ milestone, place, rights, onOpen }: MilestoneHeadingProps) {
  const ending = ENDING.filter(isOpen(milestone, rights));
  return (
    <Section title={milestone.name} testID="milestone-heading">
      <Stack gap={4}>
        <FactRows items={factsOf(milestone, place)} testID="milestone-facts" />
        {ending.length > 0 ? (
          <Row gap={5} wrap>
            {ending.map(({ opening, label }) => (
              <Button
                key={opening}
                variant="link"
                size="sm"
                onPress={() => onOpen(opening)}
                testID={`milestone-${opening}`}
              >
                {label}
              </Button>
            ))}
          </Row>
        ) : null}
      </Stack>
    </Section>
  );
}
