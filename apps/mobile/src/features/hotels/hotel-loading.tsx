import { View } from "react-native";

import { Button, Row, Screen, Skeleton, Stack, uiCopy, useLayoutAt } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { PicturePage } from "@/components/picture-page";

interface HotelLoadingProps {
  readonly onBack: () => void;
}

/** The desk's page: the pictures across, then the hotel beside its card. */
function DeskLoading({ onBack }: HotelLoadingProps) {
  return (
    <Screen width="split" testID="hotel-detail-loading">
      <BackLink label="Back" onPress={onBack} />
      <Skeleton className="h-96 w-full rounded-3xl xl:h-112" />
      <Row gap={6} align="start">
        <Skeleton className="h-96 flex-1 rounded-3xl" />
        <Skeleton className="h-96 w-80 rounded-3xl xl:w-96" />
      </Row>
    </Screen>
  );
}

/** The phone's page: the picture, then the name and the costs on the paper sheet. */
function PhoneLoading({ onBack }: HotelLoadingProps) {
  return (
    <PicturePage
      sheet="paper"
      height="lg"
      picture={
        <View className="absolute inset-0">
          <Skeleton className="h-full w-full rounded-none" />
        </View>
      }
      controls={
        <Button
          variant="paper"
          size="sm"
          icon="arrow-left"
          accessibilityLabel={uiCopy.screenHeader.back}
          onPress={onBack}
        />
      }
      testID="hotel-detail-loading"
    >
      <Stack gap={3}>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-10 w-64" />
      </Stack>
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-48 w-full rounded-lg" />
    </PicturePage>
  );
}

/** The hotel page's shape while it loads, on a phone or at a desk, with the way back already live. */
export function HotelLoading({ onBack }: HotelLoadingProps) {
  const isDesk = useLayoutAt("lg");
  return isDesk ? <DeskLoading onBack={onBack} /> : <PhoneLoading onBack={onBack} />;
}
