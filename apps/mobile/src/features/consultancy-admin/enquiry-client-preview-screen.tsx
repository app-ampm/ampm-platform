import { View } from "react-native";

import { useEnquiryClientPreview, useStaffEnquiry, useStaffProposals } from "@ampm/api-client";
import type {
  HotelEnquiryClientDetailView,
  HotelEnquiryStaffDetailView,
  HotelProposalInternalView,
} from "@ampm/core";
import {
  Callout,
  Columns,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { EnquiryAbout } from "../consultancy/enquiry-about";
import { EnquiryActivity } from "../consultancy/enquiry-activity";
import { EnquiryDetailLoading } from "../consultancy/enquiry-detail-loading";
import { EnquiryBubble } from "../consultancy/enquiry-message";
import { EnquiryStandingPaper } from "../consultancy/enquiry-standing";
import { enquiryLine } from "../consultancy/enquiry.format";
import { savedStatus } from "../portal/saved-status.format";

import { newestVersion } from "./consultancy-admin.format";
import { ENQUIRY_FALLBACK_TITLE } from "./enquiry-heading";
import { EnquiryPicture } from "./enquiry-picture";
import { PreviewProposal } from "./preview-proposal";
import { enquiryHref } from "./queue-filter";

const ENQUIRY_PREVIEW_NOTICE =
  "This is the enquiry as the client reads it: the stay, where it stands, the proposal, and what has happened that they can see. What only they can press is left out.";

type Staff = HotelEnquiryStaffDetailView | undefined;

/** The hotel's picture with its name and the stay on a plate, as the client's page opens. */
function PreviewPicture({
  enquiry,
  staff,
}: {
  readonly enquiry: HotelEnquiryClientDetailView;
  readonly staff: Staff;
}) {
  return (
    <View className="h-64 justify-end overflow-hidden rounded-xl p-4.5 md:h-80 md:rounded-3xl md:p-6">
      {staff ? <EnquiryPicture enquiry={staff} /> : null}
      <View className="max-w-full self-start rounded-lg bg-surface px-4.5 pb-3 pt-2.5 md:rounded-bar md:px-6 md:pb-3.5 md:pt-3">
        <Text variant="title" aria-level={2} className="text-2xl md:text-3xl lg:text-4xl">
          {staff?.hotelName ?? ENQUIRY_FALLBACK_TITLE}
        </Text>
        <Text weight="semibold">{enquiryLine(enquiry, new Date())}</Text>
      </View>
    </View>
  );
}

interface BodyProps {
  readonly enquiry: HotelEnquiryClientDetailView;
  readonly staff: Staff;
  readonly proposal: HotelProposalInternalView | undefined;
}

/** Portal-Enquiry with nothing to press: the hotel and what is known, beside the proposal. */
function PreviewBody({ enquiry, staff, proposal }: BodyProps) {
  return (
    <Columns ratios={[1.2, 1]} gap={5} align="start">
      <Stack gap={5}>
        <PreviewPicture enquiry={enquiry} staff={staff} />
        <EnquiryBubble events={enquiry.events} />
        <EnquiryAbout enquiry={enquiry} />
        <EnquiryActivity events={enquiry.events} />
      </Stack>
      <Stack gap={5}>
        {proposal ? <PreviewProposal proposal={proposal} /> : null}
        <EnquiryStandingPaper enquiry={enquiry} />
      </Stack>
    </Columns>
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
  const chip = preview.data ? savedStatus(preview.data, new Date()).chip : null;
  return (
    <Screen
      width="wide"
      header={
        <ScreenHeader
          title="What the client sees"
          onBack={back}
          backLabel="Back to the enquiry"
          trailing={chip ? <StatusChip {...chip} /> : null}
        />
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
