import { useRouter } from "expo-router";

import { useHotelClientPreview } from "@ampm/api-client";
import type { HotelClientPreview } from "@ampm/core";
import {
  Callout,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { HotelPage, type HotelPageProps } from "@/features/hotels/hotel-detail-screen";
import { useGoToSignIn } from "@/navigation/sign-in";

import { hotelPreviewNotice } from "./hotel-client-preview.format";

/** No client actions: a staff member previewing the page cannot save or ask for the client. */
const NO_ACTIONS: HotelPageProps["permissions"] = { canSave: false, canRequest: false };

function PreviewNotice({
  preview,
  onBack,
}: {
  readonly preview: HotelClientPreview;
  readonly onBack: () => void;
}) {
  const notice = hotelPreviewNotice(preview);
  return (
    <Callout
      kind={notice.kind}
      title={notice.title}
      action={{ label: "Back to the hotel record", onPress: onBack }}
      className="mb-4"
      testID="hotel-preview-notice"
    >
      {notice.text}
    </Callout>
  );
}

/**
 * Staff "Preview as client" on a hotel (TW-21, D-236): the client hotel page itself, fed by the client
 * serializer through the staff preview route, under a notice that says so and, for a draft or inactive
 * hotel, that clients cannot open it yet. The page's client actions are left out.
 */
export function HotelClientPreviewScreen({ hotelId }: { readonly hotelId: string }) {
  const router = useRouter();
  const goToSignIn = useGoToSignIn();
  const preview = useHotelClientPreview(hotelId);
  const isDesktop = useLayoutAt("lg");
  const onBack = () => router.back();
  if (preview.isSuccess) {
    const banner = <PreviewNotice preview={preview.data} onBack={onBack} />;
    return (
      <HotelPage
        hotel={preview.data.hotel}
        permissions={NO_ACTIONS}
        isDesktop={isDesktop}
        onBack={onBack}
        banner={banner}
      />
    );
  }
  return (
    <Screen
      glow="top"
      width="content"
      header={<ScreenHeader eyebrow="Hotels" title="Preview as client" onBack={onBack} />}
    >
      {preview.isError ? (
        <QueryErrorState
          error={preview.error}
          onRetry={() => void preview.refetch()}
          onSignIn={goToSignIn}
          notFound={{ title: "Hotel not found" }}
        />
      ) : (
        <Stack gap={4} testID="hotel-preview-loading">
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </Stack>
      )}
    </Screen>
  );
}
