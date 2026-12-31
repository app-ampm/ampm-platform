import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { figureText, type HotelView } from "@ampm/core";
import {
  Band,
  Button,
  cn,
  focusRingStyles,
  Icon,
  PhotoHero,
  Text,
  placePhoto,
  type PageLink,
} from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";
import { DiscoveryTabs } from "@/navigation/discovery-tabs";

import { SaveHeartButton } from "./hotel-actions";
import { HotelPhoto } from "./hotel-photo";
import { HotelPrice, HotelRateDay } from "./hotel-price";
import { destinationLabel } from "./hotels.format";
import { hotelFacts, tooSmall } from "./search.format";

interface SearchTopProps {
  /** The place the search is on; null for every place. */
  readonly place: string | null;
}

/** The search at a desk (AHotels): the place across the window, its name and the search bar at the foot. */
export function SearchTop({ place, children }: SearchTopProps & { readonly children: ReactNode }) {
  return (
    <PhotoHero
      photo={placePhoto(place)}
      top={
        <Band columnClassName="pt-4.5">
          <DiscoveryTabs current="search" />
        </Band>
      }
      className="min-h-96"
      testID="hotels-top"
    >
      <Band columnClassName="gap-6 pb-7">
        <Text variant="title" className="text-6xl lg:text-6.5xl">
          {place ?? "Hotels"}
        </Text>
        {children}
      </Band>
    </PhotoHero>
  );
}

interface PhoneSearchProps extends SearchTopProps {
  /** "19 to 21 Nov, 260 guests"; empty while neither is known. */
  readonly about: string;
  readonly filtersOn: number;
  readonly onOpenFilters: () => void;
}

const ON_PICTURE =
  "min-h-13 flex-row items-center rounded border border-transparent bg-surface/85 active:opacity-80 web:cursor-pointer";

/** The search as a line on the picture: where in bold, then when and for whom. It opens the filters. */
function SearchField({ place, about, onOpenFilters }: Omit<PhoneSearchProps, "filtersOn">) {
  const where = place ?? "Anywhere";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Change the search: ${[where, about].filter(Boolean).join(", ")}`}
      onPress={onOpenFilters}
      className={cn(ON_PICTURE, "min-w-0 flex-1 gap-3 px-4", focusRingStyles)}
      testID="hotel-search-field"
    >
      <Icon name="search" size="sm" tone="accent" />
      <Text tone="primary" className="shrink text-sm" numberOfLines={2}>
        <Text weight="semibold" tone="primary" className="text-sm">
          {where}
        </Text>
        {about ? `, ${about}` : ""}
      </Text>
    </Pressable>
  );
}

/** Brown with a gold line while a filter is on, and it says how many. */
function FiltersButton({
  filtersOn,
  onOpenFilters,
}: Pick<PhoneSearchProps, "filtersOn" | "onOpenFilters">) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={filtersOn > 0 ? `Filters, ${filtersOn} on` : "Filters"}
      onPress={onOpenFilters}
      className={cn(
        ON_PICTURE,
        "w-13 justify-center",
        filtersOn > 0 && "border-brand bg-highlight",
        focusRingStyles,
      )}
      testID="hotel-filters-button"
    >
      <Icon name="sliders" tone="primary" />
    </Pressable>
  );
}

/** Over a phone's picture: the hotel pages, then where and for whom, which opens the filters. */
function PhoneSearch({ filtersOn, ...search }: PhoneSearchProps) {
  const insets = useSafeAreaInsets();
  return (
    // The status bar's height is the device's own measure.
    <View className="gap-3 px-5 pt-2" style={{ marginTop: insets.top }}>
      <ClockOverPicture />
      <DiscoveryTabs current="search" />
      <View className="flex-row gap-2.5">
        <SearchField {...search} />
        <FiltersButton filtersOn={filtersOn} onOpenFilters={search.onOpenFilters} />
      </View>
    </View>
  );
}

interface FirstHotelProps {
  readonly hotel: HotelView;
  readonly guests: number | null;
  readonly link: PageLink;
  readonly canSave: boolean;
  /** Room over the words for the picture to be seen. */
  readonly hasPicture: boolean;
}

/** The first hotel found, large, with what it holds and costs, and the page's one gold button. */
function FirstHotel({ hotel, guests, link, canSave, hasPicture }: FirstHotelProps) {
  const small = tooSmall(hotel.summary, guests);
  const holds = guests !== null && hotel.summary.capacity !== null && !small;
  return (
    <View className={cn("gap-2.5 px-5 pb-4.5", hasPicture ? "pt-40" : "pt-9")} testID="first-hotel">
      {holds ? (
        <Text variant="caption" weight="semibold" tone="primary">
          {`Holds all ${figureText(guests)} guests`}
        </Text>
      ) : null}
      <Text variant="hero" aria-level={2}>
        {hotel.name}
      </Text>
      <Text variant="bodySmall">
        {[destinationLabel(hotel.destination), hotelFacts(hotel)].filter(Boolean).join(". ")}
      </Text>
      {small ? (
        <Text variant="bodySmall" tone="accent">
          {small}
        </Text>
      ) : null}
      <View className="flex-row items-end justify-between gap-3">
        <View className="shrink gap-0.5">
          <HotelPrice range={hotel.summary.priceRange} />
          <HotelRateDay summary={hotel.summary} />
        </View>
        <View className="flex-row items-center gap-2.5">
          {canSave ? <SaveHeartButton hotel={hotel} namedLabel /> : null}
          <Button {...link} accessibilityLabel={`View ${hotel.name}`} testID="first-hotel-view">
            View
          </Button>
        </View>
      </View>
    </View>
  );
}

export interface PhoneSearchTopProps extends PhoneSearchProps {
  /** The first hotel found, which the page opens on; null while there is none, or while hotels are being picked. */
  readonly first: Omit<FirstHotelProps, "hasPicture"> | null;
}

/**
 * The search on a phone (AmHotels): it opens on the first hotel it found, with where and for whom over the picture. Until
 * there is one it stands on the place instead. A hotel without a photo has a plain band, never the place's picture.
 */
export function PhoneSearchTop({ first, ...search }: PhoneSearchTopProps) {
  const title = search.place ?? "Hotels";
  const isPlain = first !== null && first.hotel.coverUrl === null;
  const picture = first ? (
    isPlain ? null : (
      <HotelPhoto hotel={first.hotel} className="absolute inset-0 h-full w-full" />
    )
  ) : undefined;
  return (
    <PhotoHero
      photo={picture === undefined ? placePhoto(search.place) : { picture }}
      top={<PhoneSearch {...search} />}
      className={first && !isPlain ? "min-h-112" : "min-h-80"}
      testID="hotels-top"
    >
      {/* The page is the place's hotels; the hotel it opens on is the first of them. */}
      {first ? (
        <>
          <Text accessibilityRole="header" aria-level={1} className="native:hidden web:sr-only">
            {title}
          </Text>
          <FirstHotel {...first} hasPicture={!isPlain} />
        </>
      ) : (
        <Text variant="hero" className="px-5 pb-4.5">
          {title}
        </Text>
      )}
    </PhotoHero>
  );
}
