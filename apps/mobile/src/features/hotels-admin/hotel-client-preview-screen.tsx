import { useHotelClientPreview } from "@ampm/api-client";
import type { HotelClientPreview } from "@ampm/core";
import { Callout, QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { HotelPage, type HotelPageProps } from "@/features/hotels/hotel-page";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { hotelPreviewNotice } from "./hotel-client-preview.format";
import { hotelDetailsHref } from "./hotel-record.format";

/** No client actions: a staff member previewing the page cannot save or ask for the client. */
const NO_ACTIONS: HotelPageProps["permissions"] = { canSave: false, canRequest: false };

function PreviewNotice({ preview }: { readonly preview: HotelClientPreview }) {
  const notice = hotelPreviewNotice(preview);
  return (
    <Callout kind={notice.kind} title={notice.title} testID="hotel-preview-notice">
      {notice.text}
    </Callout>
  );
}

function PreviewLoading() {
  return (
    <Stack gap={4} testID="hotel-preview-loading">
      <Skeleton className="h-64 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
    </Stack>
  );
}

/**
 * Staff "See what clients see" on a hotel (TW-21, D-236): the client hotel page itself, fed by the client
 * serializer through the staff preview route, under a notice that says so and, for a draft or inactive
 * hotel, that clients cannot open it yet. The page's client actions are left out.
 */
export function HotelClientPreviewScreen({ hotelId }: { readonly hotelId: string }) {
  const goToSignIn = useGoToSignIn();
  const preview = useHotelClientPreview(hotelId);
  const onBack = useBackTo(hotelDetailsHref(hotelId));
  if (preview.isSuccess) {
    const banner = <PreviewNotice preview={preview.data} />;
    return (
      <HotelPage
        hotel={preview.data.hotel}
        permissions={NO_ACTIONS}
        guests={null}
        dates={null}
        asked={null}
        onBack={onBack}
        upLink={{ label: "Back to the team’s page", onPress: onBack }}
        banner={banner}
      />
    );
  }
  return (
    <Screen
      width="content"
      header={
        <ScreenHeader title="What clients see" onBack={onBack} backLabel="Back to the hotel" />
      }
    >
      {preview.isError ? (
        <QueryErrorState
          error={preview.error}
          onRetry={() => void preview.refetch()}
          onSignIn={goToSignIn}
          notFound={{ title: "Hotel not found" }}
        />
      ) : (
        <PreviewLoading />
      )}
    </Screen>
  );
}
