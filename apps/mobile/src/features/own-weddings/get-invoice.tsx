import { useClientInvoiceLink } from "@ampm/api-client";
import type { FamilyMilestone } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

/** Opens the PDF of the invoice AMPM sent, beside the way to pay it (ABudget). */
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
      variant="link"
      loading={link.isPending}
      onPress={open}
      accessibilityLabel={`Get the invoice, ${invoice.number}`}
      testID="payment-get-invoice"
    >
      Get the invoice
    </Button>
  );
}
