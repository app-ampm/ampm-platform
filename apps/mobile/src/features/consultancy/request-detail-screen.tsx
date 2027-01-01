import { useHotelEnquiry } from "@ampm/api-client";
import { QueryErrorState, Screen } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { EnquiryDetail } from "./enquiry-detail";
import { EnquiryDetailLoading } from "./enquiry-detail-loading";
import { EnquiryHeader } from "./enquiry-header";

/**
 * CP-09 (AProposal, ABooking, ABooked): one hotel the client has asked, how far it has come, the proposal and their
 * answer to it, what they asked for, and, after a yes, the booking step by step.
 */
export function RequestDetailScreen({ enquiryId }: { readonly enquiryId: string }) {
  const enquiry = useHotelEnquiry(enquiryId);
  const goToSignIn = useGoToSignIn();
  if (enquiry.data) return <EnquiryDetail key={enquiry.data.id} enquiry={enquiry.data} />;
  return (
    <Screen width="wide" header={<EnquiryHeader enquiry={undefined} />}>
      {enquiry.isError ? (
        <QueryErrorState
          error={enquiry.error}
          onRetry={() => void enquiry.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to see this enquiry" }}
          notFound={{ title: "We can’t find this enquiry" }}
        />
      ) : (
        <EnquiryDetailLoading />
      )}
    </Screen>
  );
}
