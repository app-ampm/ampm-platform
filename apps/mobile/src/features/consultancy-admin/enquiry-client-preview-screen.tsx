import { useRouter } from "expo-router";

import { useEnquiryClientPreview, useStaffEnquiry } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Callout, QueryErrorState, Screen, ScreenHeader, Stack, StatusChip } from "@ampm/ui";

import { enquiryChip } from "@/features/consultancy/consultancy.format";
import { EnquiryActivity } from "@/features/consultancy/enquiry-activity";
import { EnquiryDetailLoading } from "@/features/consultancy/enquiry-detail-loading";
import { EnquirySummary } from "@/features/consultancy/enquiry-summary";
import { useGoToSignIn } from "@/navigation/sign-in";

export const ENQUIRY_PREVIEW_NOTICE =
  "This is the request as the client sees it: the stay, its progress, what they told us and the activity they can see. Their own actions are left out; the agreement, proposals and visits they see are the ones on this enquiry.";

/** The client's view itself: the summary as they read it (nothing to edit), then their activity. */
function PreviewBody({
  enquiry,
  onBack,
}: {
  readonly enquiry: HotelEnquiryClientDetailView;
  readonly onBack: () => void;
}) {
  return (
    <Stack gap={6}>
      <Callout
        kind="info"
        title="Preview as client"
        action={{ label: "Back to the enquiry", onPress: onBack }}
        testID="enquiry-preview-notice"
      >
        {ENQUIRY_PREVIEW_NOTICE}
      </Callout>
      <EnquirySummary enquiry={enquiry} readOnly />
      <EnquiryActivity events={enquiry.events} />
    </Stack>
  );
}

/**
 * Staff "Preview as client" on an enquiry (TW-21, D-236): the client's own detail view of it, built by
 * the client serializer on the server (`previewAsClient`), so the internal notes, the staff-only events
 * and the internal amounts never show. Titled with the hotel's name from the staff record, the status
 * chip the client sees at the right.
 */
export function EnquiryClientPreviewScreen({ enquiryId }: { readonly enquiryId: string }) {
  const router = useRouter();
  const goToSignIn = useGoToSignIn();
  const preview = useEnquiryClientPreview(enquiryId);
  const staff = useStaffEnquiry(enquiryId);
  const chip = preview.data ? enquiryChip(preview.data) : null;
  const onBack = () => router.back();
  return (
    <Screen
      glow="top"
      width="content"
      header={
        <ScreenHeader
          eyebrow="Preview as client"
          title={staff.data?.hotelName ?? "Hotel request"}
          onBack={onBack}
          trailing={chip ? <StatusChip label={chip.label} tone={chip.tone} /> : null}
        />
      }
    >
      {preview.isSuccess ? (
        <PreviewBody enquiry={preview.data} onBack={onBack} />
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
