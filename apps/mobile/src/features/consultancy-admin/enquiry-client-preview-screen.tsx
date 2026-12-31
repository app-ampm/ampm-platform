import { View } from "react-native";

import { useEnquiryClientPreview, useStaffEnquiry, useStaffProposals } from "@ampm/api-client";
import type {
  HotelEnquiryClientDetailView,
  HotelEnquiryStaffDetailView,
  HotelProposalInternalView,
} from "@ampm/core";
import { Callout, QueryErrorState, Screen, ScreenHeader, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { EnquiryAbout } from "../consultancy/enquiry-about";
import { EnquiryActivity } from "../consultancy/enquiry-activity";
import { EnquiryDetailLoading } from "../consultancy/enquiry-detail-loading";
import { EnquiryProgress, EnquiryStanding } from "../consultancy/enquiry-header";
import { EnquiryMessage } from "../consultancy/enquiry-message";
import { stayLine } from "../consultancy/enquiry.format";

import { newestVersion } from "./consultancy-admin.format";
import { ENQUIRY_FALLBACK_TITLE } from "./enquiry-heading";
import { PreviewProposal } from "./preview-proposal";
import { enquiryHref } from "./queue-filter";

const ENQUIRY_PREVIEW_NOTICE =
  "This is the enquiry as the client reads it: the stay, where it stands, the proposal, and what has happened that they can see. What only they can press is left out.";

type Staff = HotelEnquiryStaffDetailView | undefined;

interface HeadProps {
  readonly enquiry: HotelEnquiryClientDetailView;
  readonly staff: Staff;
}

/** The head of the client's own page: the hotel, the stay, how far it has come and where it stands. */
function PreviewHead({ enquiry, staff }: HeadProps) {
  return (
    <View className="gap-4.5">
      <View className="gap-1.5">
        <Text variant="title" aria-level={2} className="lg:text-6xl">
          {staff?.hotelName ?? ENQUIRY_FALLBACK_TITLE}
        </Text>
        <Text>{stayLine(enquiry)}</Text>
      </View>
      <EnquiryProgress enquiry={enquiry} />
      <EnquiryStanding enquiry={enquiry} />
    </View>
  );
}

interface BodyProps extends HeadProps {
  readonly proposal: HotelProposalInternalView | undefined;
}

/** The client's page with nothing to press: what is known, beside the proposal. */
function PreviewBody({ enquiry, staff, proposal }: BodyProps) {
  return (
    <>
      <PreviewHead enquiry={enquiry} staff={staff} />
      <PageColumns
        ratio={1}
        isSideFirst
        main={
          <>
            <EnquiryMessage events={enquiry.events} />
            <EnquiryAbout enquiry={enquiry} />
            <EnquiryActivity events={enquiry.events} />
          </>
        }
        side={proposal ? <PreviewProposal proposal={proposal} /> : null}
      />
    </>
  );
}

/**
 * The enquiry as its client sees it, for the team to check (D-236, "See what Ananya sees"): the client's
 * own view of it, built by the client serializer on the server, so the team's notes and entries never
 * show. The proposal is drawn from the client's copy of the newest version (`clientCopy`), a draft too,
 * which says that they don't have it yet.
 */
export function EnquiryClientPreviewScreen({ enquiryId }: { readonly enquiryId: string }) {
  const back = useBackTo(enquiryHref(enquiryId, null));
  const goToSignIn = useGoToSignIn();
  const preview = useEnquiryClientPreview(enquiryId);
  const staff = useStaffEnquiry(enquiryId).data;
  const proposal = newestVersion(useStaffProposals(enquiryId).data?.items ?? []);
  return (
    <Screen
      width="wide"
      header={
        <ScreenHeader title="What the client sees" onBack={back} backLabel="Back to the enquiry" />
      }
    >
      {preview.isSuccess ? (
        <>
          <Callout kind="info" title="Only for checking" testID="enquiry-preview-notice">
            {ENQUIRY_PREVIEW_NOTICE}
          </Callout>
          <PreviewBody enquiry={preview.data} staff={staff} proposal={proposal} />
        </>
      ) : preview.isError ? (
        <QueryErrorState
          error={preview.error}
          onRetry={() => void preview.refetch()}
          onSignIn={goToSignIn}
          notFound={{ title: "Enquiry not found" }}
        />
      ) : (
        <EnquiryDetailLoading />
      )}
    </Screen>
  );
}
