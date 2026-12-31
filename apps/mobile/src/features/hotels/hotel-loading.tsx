import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Band, Button, Screen, Skeleton, uiCopy, useLayoutAt } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { ClockOverPicture } from "@/components/clock-over-picture";

interface HotelLoadingProps {
  readonly onBack: () => void;
}

function WayBack({ onBack }: HotelLoadingProps) {
  const isDesk = useLayoutAt("lg");
  const insets = useSafeAreaInsets();
  if (isDesk) return <BackLink label="Back" onPress={onBack} />;
  return (
    <View style={{ marginTop: insets.top }}>
      <ClockOverPicture />
      <Button
        variant="night"
        size="sm"
        icon="arrow-left"
        accessibilityLabel={uiCopy.screenHeader.back}
        onPress={onBack}
      />
    </View>
  );
}

/** The hotel page's shape while it loads, its picture over the answers and the costs, with the way back already live. */
export function HotelLoading({ onBack }: HotelLoadingProps) {
  const isDesk = useLayoutAt("lg");
  return (
    <Screen width="bands" edges={isDesk ? "inset" : "bleed"} testID="hotel-detail-loading">
      <View className="min-h-112 justify-between bg-surface-inset lg:min-h-160">
        <Band columnClassName="pt-2 lg:pt-5">
          <WayBack onBack={onBack} />
        </Band>
        <Band columnClassName="gap-3 pb-4 lg:pb-9">
          <Skeleton className="h-12 w-64 lg:h-24 lg:w-160" />
          <Skeleton className="h-5 w-56 lg:w-96" />
        </Band>
      </View>
      <Band columnClassName="gap-7 pb-12 pt-16 lg:flex-row lg:items-start lg:gap-16 lg:pt-24">
        <View className="gap-5 lg:flex-1">
          <Skeleton className="h-12 w-64 lg:w-96" />
          <Skeleton className="h-64 w-full" />
        </View>
        <Skeleton className="h-96 w-full rounded lg:w-96 xl:w-112" />
      </Band>
    </Screen>
  );
}
