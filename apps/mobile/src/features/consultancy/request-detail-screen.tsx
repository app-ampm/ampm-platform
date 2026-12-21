import { useRouter } from "expo-router";

import { useHotelEnquiry } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { EnquiryDetail } from "./enquiry-detail";
import { EnquiryDetailLoading } from "./enquiry-detail-loading";
import { enquiryLine } from "./enquiry.format";
import { useEnquiryHotel } from "./use-enquiry-hotel";

/** Back to where the client came from; from a notice, with nothing behind it, to their enquiries. */
function useBackToEnquiries(): () => void {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace("/portal/requests"));
}

function DetailHeader({ enquiry }: { readonly enquiry: HotelEnquiryClientDetailView | undefined }) {
  const { isWide } = useWindowClass();
  const back = useBackToEnquiries();
  const { name } = useEnquiryHotel(enquiry?.hotelId ?? "");
  // At a desk the hotel's name stands on its picture, except on a draft, which has none.
  if (isWide && enquiry?.status !== "draft")
    return <BackLink label="My enquiries" onPress={back} />;
  return (
    <ScreenHeader
      title={name}
      subtitle={enquiry ? enquiryLine(enquiry, new Date()) : undefined}
      onBack={back}
      backLabel="Back to my enquiries"
    />
  );
}

/**
 * CP-09 (App-Enquiry, Portal-Enquiry): one hotel the client has asked, how far it has come, the
 * proposal and their answer to it, and what they asked for.
 */
export function RequestDetailScreen({ enquiryId }: { readonly enquiryId: string }) {
  const enquiry = useHotelEnquiry(enquiryId);
  const goToSignIn = useGoToSignIn();
  return (
    <Screen width="split" header={<DetailHeader enquiry={enquiry.data} />}>
      {enquiry.isPending ? (
        <EnquiryDetailLoading />
      ) : enquiry.isError ? (
        <QueryErrorState
          error={enquiry.error}
          onRetry={() => void enquiry.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to see this enquiry" }}
          notFound={{ title: "We can’t find this enquiry" }}
        />
      ) : (
        <EnquiryDetail key={enquiry.data.id} enquiry={enquiry.data} />
      )}
    </Screen>
  );
}
