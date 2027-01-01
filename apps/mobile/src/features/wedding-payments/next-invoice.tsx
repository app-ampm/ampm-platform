import { useState } from "react";

import {
  formatNearDay,
  type PaymentMilestone,
  type WeddingPayments,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { InvoiceSheet } from "./invoice-sheet";
import { MilestoneAskSheet } from "./milestone-ask-sheet";
import { nextToAsk, THE_REST } from "./payments.format";
import { usePaymentPermissions } from "./use-payment-permissions";

/** "₹10,00,000 for “Before the invitations go”, due 6 February. Invoice AMPM-26-0143." */
function aboutWords({ invoice, name, amount, dueDate }: PaymentMilestone): string {
  const asked = invoice?.amount ?? amount;
  const day = invoice?.dueDate ?? dueDate;
  const due = day ? `, due ${formatNearDay(day, new Date())}` : "";
  const number = invoice ? ` Invoice ${invoice.number}.` : "";
  return `${asked ? priceText(asked) : THE_REST} for “${name}”${due}.${number}`;
}

const STEP = {
  write: {
    title: "Add the next invoice",
    words:
      "Make it in your accounts software, then write it down here. AMPM never makes one itself.",
  },
  attach: {
    title: "Add its PDF",
    words: "It’s written down, and waits for the file from your accounts software.",
  },
  send: {
    title: "Send the next invoice",
    words: "Its file is here. The family reads it once you send it.",
  },
} as const;

type Step = keyof typeof STEP;

const stepOf = ({ invoice }: PaymentMilestone): Step =>
  invoice ? (invoice.file ? "send" : "attach") : "write";

type Opening = "invoice" | "send";

interface NextButtonsProps {
  readonly projectId: string;
  readonly milestone: PaymentMilestone;
  readonly onOpen: (opening: Opening) => void;
}

function NextButtons({ projectId, milestone, onOpen }: NextButtonsProps) {
  const link = usePageLink();
  const page = link(weddingMilestoneHref(projectId, milestone.id));
  const step = stepOf(milestone);
  if (step === "write") {
    return (
      <Button variant="ink" fullWidth onPress={() => onOpen("invoice")} testID="next-write">
        Write down its invoice
      </Button>
    );
  }
  if (step === "attach") {
    return (
      <Button variant="ink" fullWidth {...page} testID="next-open">
        Attach its file
      </Button>
    );
  }
  return (
    <Row gap={2.5} wrap>
      <Button variant="ink" onPress={() => onOpen("send")} testID="next-send">
        Send now
      </Button>
      <Button variant="secondary" {...page} testID="next-open">
        Look at it
      </Button>
    </Row>
  );
}

export interface NextInvoiceProps {
  readonly wedding: WeddingProjectStaffView;
  readonly payments: Pick<WeddingPayments, "milestones">;
}

/**
 * What the family is asked for next, on the page's ivory card (AInvoices): the first part with no invoice with them,
 * and the one step that brings it nearer. Nothing once every part has been asked for, or for someone who only reads.
 *
 *   <NextInvoice wedding={wedding} payments={payments} />
 */
export function NextInvoice({ wedding, payments }: NextInvoiceProps) {
  const { canChange } = usePaymentPermissions(wedding).client;
  const [opening, setOpening] = useState<Opening | null>(null);
  const milestone = nextToAsk(payments);
  if (!milestone || !canChange) return null;
  const { title, words } = STEP[stepOf(milestone)];
  const close = (): void => setOpening(null);
  return (
    <>
      <Panel tone="ivory" title={title} testID="next-invoice">
        <Text className="text-md">{aboutWords(milestone)}</Text>
        <Text className="mb-1.5 text-md">{words}</Text>
        <NextButtons projectId={wedding.id} milestone={milestone} onOpen={setOpening} />
      </Panel>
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
    </>
  );
}
