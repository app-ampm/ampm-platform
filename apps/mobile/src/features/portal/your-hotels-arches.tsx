import { useRouter } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";

import { Link, Row, Skeleton, Stack, StatusChip, Text, cn, focusRingStyles } from "@ampm/ui";

import { compareHref } from "@/navigation/discovery-tabs";

import { HotelArch } from "../hotels/hotel-photo";
import { yourHotelsTitle } from "./saved-status.format";
import type { YourHotel, YourHotels } from "./use-your-hotels";

/** The boards stand three arches across a phone. */
const SHOWN = 3;
const ARCH = { width: 112, height: 118 } as const;

function HotelInArch({ entry, status }: YourHotel) {
  const router = useRouter();
  const { hotel } = entry;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${hotel.name}, ${status.chip.label}`}
      onPress={() => router.push({ pathname: "/hotels/[id]", params: { id: hotel.id } })}
      className={cn(
        "w-30 items-center gap-2 rounded active:opacity-80 web:cursor-pointer",
        focusRingStyles,
      )}
      testID={`your-hotel-${hotel.id}`}
    >
      <HotelArch hotel={hotel} edge="gold" {...ARCH} />
      <Text variant="label" tone="primary" align="center" numberOfLines={3} className="lg:text-sm">
        {hotel.name}
      </Text>
      <StatusChip
        label={status.chip.label}
        tone={status.chip.tone}
        size="sm"
        className="self-center"
      />
    </Pressable>
  );
}

function ArchesHeading({ yours }: { readonly yours: YourHotels }) {
  const count = yours.saved.length;
  const canCompare = compareHref(yours.saved) !== "/hotels/saved";
  return (
    <Row justify="between" align="center" gap={2} wrap>
      <Text variant="heading">{yourHotelsTitle(count)}</Text>
      <Link
        href={canCompare ? compareHref(yours.saved) : "/hotels/saved"}
        variant="standalone"
        accessibilityLabel={canCompare ? "Compare these hotels" : "See all your saved hotels"}
        testID="your-hotels-link"
      >
        {canCompare ? "Compare" : "See all"}
      </Link>
    </Row>
  );
}

/**
 * The hotels the client kept, on a phone's home: up to three in arches, each with where its enquiry
 * stands. Before the first one is saved the home has nothing to show here.
 */
export function YourHotelsArches({ yours }: { readonly yours: YourHotels }) {
  if (yours.isPending) {
    return (
      <View testID="your-hotels-loading" accessible accessibilityLabel="Loading your hotels">
        <Skeleton className="h-48 w-full rounded-xl" />
      </View>
    );
  }
  if (yours.hotels.length === 0) return null;
  const isFull = yours.hotels.length >= SHOWN;
  return (
    <Stack gap={2} testID="your-hotels">
      <ArchesHeading yours={yours} />
      {/* Three fit a phone from 390; on a narrower one the row runs to the screen's edge and scrolls. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-4.5 grow-0"
        contentContainerClassName={cn(
          "grow items-start px-3.5",
          isFull ? "justify-between" : "gap-4",
        )}
      >
        {yours.hotels.slice(0, SHOWN).map((hotel) => (
          <HotelInArch key={hotel.entry.id} {...hotel} />
        ))}
      </ScrollView>
    </Stack>
  );
}
