import { useServiceAgreements } from "@ampm/api-client";
import type { ServiceAgreementClientView } from "@ampm/core";
import { Link, Section, SectionError, Skeleton, Stack } from "@ampm/ui";

import { ClientAgreementCard } from "../consultancy/client-agreement-card";

/** One agreement, and for one AMPM raised on a hotel request, the way back to that request. */
function PlanAgreement({ agreement }: { readonly agreement: ServiceAgreementClientView }) {
  return (
    <Stack gap={2}>
      <ClientAgreementCard agreement={agreement} />
      {agreement.hotelEnquiryId ? (
        <Link
          href={`/portal/requests/${agreement.hotelEnquiryId}`}
          variant="standalone"
          textVariant="label"
          testID={`plan-agreement-request-${agreement.id}`}
        >
          Open the enquiry
        </Link>
      ) : null}
    </Stack>
  );
}

/**
 * The paid services AMPM has sent the client, on the plan page beside the plan and receipts (CP-11,
 * TW-15, D-240): every agreement they have been sent, those raised on a hotel request included, each
 * with the same Accept card the request shows. A draft never reaches the client (the API leaves it out),
 * so the section stays away until AMPM sends one.
 */
export function PlanAgreements() {
  const agreements = useServiceAgreements();
  if (agreements.isPending) {
    return <Skeleton className="h-32 w-full rounded-lg" testID="plan-agreements-loading" />;
  }
  if (agreements.isError) {
    return (
      <SectionError
        title="Couldn't load your agreements"
        error={agreements.error}
        onRetry={() => void agreements.refetch()}
      />
    );
  }
  if (agreements.data.items.length === 0) return null;
  return (
    <Section
      title="Extra help from AMPM"
      lead="Some help costs extra. Nothing starts until you accept it here."
      testID="plan-agreements"
    >
      <Stack gap={4}>
        {agreements.data.items.map((agreement) => (
          <PlanAgreement key={agreement.id} agreement={agreement} />
        ))}
      </Stack>
    </Section>
  );
}
