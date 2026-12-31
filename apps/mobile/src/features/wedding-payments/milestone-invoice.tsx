import { useAttachInvoiceFile, useInvoiceFileLink } from "@ampm/api-client";
import { formatDay, type IssuedInvoice, type PaymentMilestone } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";
import { priceText } from "@/features/wedding-budget/budget.format";

import { InvoicePaper } from "./invoice-paper";
import type { MilestoneOpening } from "./milestone-heading";
import type { MilestoneRights } from "./milestone-steps";
import { invoiceChip } from "./payments.format";

interface InvoiceProps {
  readonly projectId: string;
  readonly milestone: PaymentMilestone;
  readonly rights: MilestoneRights;
  readonly onOpen: (opening: MilestoneOpening) => void;
}

/** What is printed on it, and whether the family has it. */
const factsOf = ({ number, amount, issueDate, dueDate, sentAt }: IssuedInvoice) => [
  { key: "number", label: "Number", value: number },
  { key: "asks", label: "Asks for", value: priceText(amount) },
  { key: "from", label: "From", value: formatDay(issueDate) },
  { key: "by", label: "Due", value: formatDay(dueDate) },
  { key: "sent", label: "Sent", value: sentAt ? formatDay(sentAt) : "The family hasn’t seen it" },
];

/** Change it, or cancel it, at the foot of the panel. */
function InvoiceButtons({ rights, onOpen }: Pick<InvoiceProps, "rights" | "onOpen">) {
  const canCancel = rights.asks.includes("cancel");
  if (!rights.canEditInvoice && !canCancel) return null;
  return (
    <Row gap={5} wrap>
      {rights.canEditInvoice ? (
        <Button
          variant="link"
          size="sm"
          onPress={() => onOpen("invoice")}
          accessibilityLabel="Change the invoice"
          testID="invoice-edit"
        >
          Change it
        </Button>
      ) : null}
      {canCancel ? (
        <Button
          variant="link"
          size="sm"
          onPress={() => onOpen("cancel")}
          accessibilityLabel="Cancel the invoice"
          testID="invoice-cancel"
        >
          Cancel it
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * The invoice of one part (TW-81, D-325): what is printed on it, its file, and whether the family has it. AMPM
 * makes it in its accounts software; here it is kept, sent and followed.
 *
 *   <MilestoneInvoice projectId={wedding.id} milestone={milestone} rights={rights} onOpen={setOpening} />
 */
export function MilestoneInvoice({ projectId, milestone, rights, onOpen }: InvoiceProps) {
  const { invoice, payments } = milestone;
  const attach = useAttachInvoiceFile(projectId, invoice?.id ?? "");
  const link = useInvoiceFileLink(projectId, invoice?.id ?? "");
  // The page's ivory card while it waits for its file: that is all that keeps it from the family.
  const isWaiting = rights.canAttach && invoice?.status === "draft" && !invoice.file;
  return (
    <Panel
      title="Its invoice"
      tone={isWaiting ? "ivory" : "night"}
      trailing={
        invoice ? (
          <StatusMark {...invoiceChip(invoice, payments, new Date())} testID="invoice-status" />
        ) : undefined
      }
      testID="milestone-paper"
    >
      {invoice ? (
        <Stack gap={3.5}>
          <FactRows isNarrow items={factsOf(invoice)} />
          <InvoicePaper
            invoice={invoice}
            attach={attach}
            canAttach={rights.canAttach}
            isNext={isWaiting}
            link={link}
          />
          <InvoiceButtons rights={rights} onOpen={onOpen} />
        </Stack>
      ) : (
        <Text tone="muted" className="text-md">
          None yet. It’s made in the accounts software, then written down here with its file.
        </Text>
      )}
    </Panel>
  );
}
