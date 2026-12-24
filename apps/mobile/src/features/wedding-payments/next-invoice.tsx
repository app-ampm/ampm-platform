import { useState } from "react";

import type { PaymentMilestone, WeddingPayments, WeddingProjectStaffView } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";
import { formatDay } from "@ampm/core";

import { InvoiceSheet } from "./invoice-sheet";
import { MilestoneAskSheet } from "./milestone-ask-sheet";
import { milestoneStanding, nextToAsk, THE_REST } from "./payments.format";
import { usePaymentPermissions } from "./use-payment-permissions";

interface NextOf {
  readonly wedding: WeddingProjectStaffView;
  readonly milestone: PaymentMilestone;
}

/** What the invoice says once it is written, or what the part asks for until then. */
function factsOf({ wedding, milestone }: NextOf): readonly FactRow[] {
  const { invoice, name } = milestone;
  const amount = invoice?.amount ?? milestone.amount;
  const dueDate = invoice?.dueDate ?? milestone.dueDate;
  return [
    { key: "to", label: "To", value: wedding.account.name },
    { key: "milestone", label: "For", value: name },
    ...(invoice ? [{ key: "number", label: "Invoice", value: invoice.number }] : []),
    { key: "amount", label: "Amount", value: amount ? priceText(amount) : THE_REST },
    { key: "due", label: "Due", value: dueDate ? formatDay(dueDate) : null },
  ];
}

type Opening = "invoice" | "send";

function NextButtons({ wedding, milestone, onOpen }: NextOf & { onOpen: (it: Opening) => void }) {
  const link = usePageLink();
  const { invoice } = milestone;
  const page = link(weddingMilestoneHref(wedding.id, milestone.id));
  if (!invoice) {
    return (
      <Button onPress={() => onOpen("invoice")} testID="next-write">
        Write down its invoice
      </Button>
    );
  }
  return (
    <Row gap={2.5} wrap>
      {invoice.file ? (
        <Button icon="send" onPress={() => onOpen("send")} testID="next-send">
          Send now
        </Button>
      ) : null}
      <Button variant={invoice.file ? "secondary" : "primary"} {...page} testID="next-open">
        {invoice.file ? "Look at it" : "Attach its file"}
      </Button>
    </Row>
  );
}

export interface NextInvoiceProps {
  readonly wedding: WeddingProjectStaffView;
  readonly payments: Pick<WeddingPayments, "milestones">;
}

/**
 * What the family is asked for next (Admin-Invoices): the first part with no invoice with them, and the one step
 * that brings it nearer. Nothing once every part has been asked for, or for someone who only reads.
 *
 *   <NextInvoice wedding={wedding} payments={payments} />
 */
export function NextInvoice({ wedding, payments }: NextInvoiceProps) {
  const { canChange } = usePaymentPermissions(wedding).client;
  const [opening, setOpening] = useState<Opening | null>(null);
  const milestone = nextToAsk(payments);
  if (!milestone || !canChange) return null;
  const isReady = Boolean(milestone.invoice?.file);
  const close = (): void => setOpening(null);
  return (
    <Panel title={isReady ? "Next one, ready" : "Next one"} testID="next-invoice">
      <FactRows items={factsOf({ wedding, milestone })} />
      <Text tone="muted">{milestoneStanding(milestone, new Date())}</Text>
      <NextButtons wedding={wedding} milestone={milestone} onOpen={setOpening} />
      <InvoiceSheet
        projectId={wedding.id}
        milestone={opening === "invoice" ? milestone : null}
        onClose={close}
      />
      <MilestoneAskSheet
        projectId={wedding.id}
        milestone={milestone}
        ask={opening === "send" ? "send" : null}
        onClose={close}
      />
    </Panel>
  );
}
