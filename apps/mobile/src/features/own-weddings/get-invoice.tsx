import { useClientInvoiceLink } from "@ampm/api-client";
import type { FamilyMilestone } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

/** Opens the PDF of the invoice AMPM sent, the main step of a payment that waits (App-Budget). */
export function GetInvoice({
  milestone: { id, invoice },
}: {
  readonly milestone: FamilyMilestone;
}) {
  const link = useClientInvoiceLink(id);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  if (!invoice) return null;
  return (
    <Button
      icon="download"
      loading={link.isPending}
      onPress={open}
      accessibilityLabel={`Get the invoice, ${invoice.number}`}
      className="grow"
      testID="payment-get-invoice"
    >
      Get the invoice
    </Button>
  );
}
