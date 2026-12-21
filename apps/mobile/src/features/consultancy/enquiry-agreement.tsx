import { useServiceAgreements } from "@ampm/api-client";
import { SectionError, Skeleton } from "@ampm/ui";

import { ClientAgreementCard } from "./client-agreement-card";

/** The service agreement raised on an enquiry, if there is one: the client accepts a `sent` one (GP-5). */
export function EnquiryAgreement({ enquiryId }: { readonly enquiryId: string }) {
  // Filtered server-side by the enquiry, so a client with many agreements never pages past this one.
  const agreements = useServiceAgreements({ hotelEnquiryId: enquiryId });
  if (agreements.isPending)
    return (
      <Skeleton className="h-32 w-full rounded-xl md:rounded-3xl" testID="agreement-loading" />
    );
  if (agreements.isError)
    return (
      <SectionError
        title="We couldn’t load your agreement"
        error={agreements.error}
        onRetry={() => void agreements.refetch()}
      />
    );
  const agreement = agreements.data.items[0];
  return agreement ? <ClientAgreementCard agreement={agreement} /> : null;
}
