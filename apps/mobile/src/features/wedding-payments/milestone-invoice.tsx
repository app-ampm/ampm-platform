import { useAttachInvoiceFile, useInvoiceFileLink } from "@ampm/api-client";
import { clientAmount, formatDay, type IssuedInvoice, type PaymentMilestone } from "@ampm/core";
import { Button, MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";

import { InvoicePaper } from "./invoice-paper";
import type { MilestoneOpening } from "./milestone-heading";
import type { MilestoneRights } from "./milestone-steps";
import { invoiceChip, invoiceDays } from "./payments.format";

interface InvoiceProps {
  readonly projectId: string;
  readonly milestone: PaymentMilestone;
  readonly rights: MilestoneRights;
  readonly onOpen: (opening: MilestoneOpening) => void;
}

function Printed({
  invoice,
  payments,
}: Pick<PaymentMilestone, "payments"> & { invoice: IssuedInvoice }) {
  const { number, amount, sentAt } = invoice;
  return (
    <Stack gap={1.5}>
      <Text weight="bold" className="text-lg">
        {number}
      </Text>
      <Row gap={2.5} align="center" wrap>
        <MoneyText amount={clientAmount(amount.minor)} variant="body" weight="extrabold" />
        <View>
          <StatusChip
            {...invoiceChip(invoice, payments, new Date())}
            size="sm"
            testID="invoice-status"
          />
        </View>
      </Row>
      <Text tone="muted">
        {sentAt
          ? `${invoiceDays(invoice)}. Sent ${formatDay(sentAt)}.`
          : `${invoiceDays(invoice)}. The family hasn’t seen it.`}
      </Text>
    </Stack>
  );
}

/** Change it, or cancel it, at the foot of the panel. */
function InvoiceButtons({ rights, onOpen }: Pick<InvoiceProps, "rights" | "onOpen">) {
  const canCancel = rights.asks.includes("cancel");
  if (!rights.canEditInvoice && !canCancel) return null;
  return (
    <Row gap={2} wrap>
      {rights.canEditInvoice ? (
        <Button
          variant="secondary"
          size="sm"
          icon="edit"
          onPress={() => onOpen("invoice")}
          accessibilityLabel="Change the invoice"
          testID="invoice-edit"
        >
          Change
        </Button>
      ) : null}
      {canCancel ? (
        <Button
          variant="ghost"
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
  return (
    <Panel title="Its invoice" testID="milestone-paper">
      {invoice ? (
        <Stack gap={3.5}>
          <Printed invoice={invoice} payments={payments} />
          <InvoicePaper
            invoice={invoice}
            attach={attach}
            canAttach={rights.canAttach}
            isNext
            link={link}
          />
          <InvoiceButtons rights={rights} onOpen={onOpen} />
        </Stack>
      ) : (
        <Text tone="muted">
          None yet. It’s made in the accounts software, then written down here with its file.
        </Text>
      )}
    </Panel>
  );
}
