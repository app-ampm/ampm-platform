import { useState, type ReactNode } from "react";
import { View } from "react-native";

import {
  formatShortDayRange,
  HOTEL_COMPARE_MIN,
  withShortMonths,
  type MeResponse,
} from "@ampm/core";
import {
  Band,
  FilterChip,
  Row,
  Screen,
  Text,
  useAnnounce,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { useHotelPagePermissions } from "./hotel-actions";
import type { HotelCompareSelection } from "./hotel-compare-select";
import { HotelFilterChips } from "./hotel-filter-chips";
import { MORE_FILTERS, orderWords } from "./hotel-filter-fields";
import { HotelFilterSheet } from "./hotel-filter-sheet";
import { HotelResults, type HotelResultsProps } from "./hotel-results";
import { HotelSearchBar } from "./hotel-search-bar";
import { PhoneSearchTop, SearchTop } from "./hotel-search-top";
import { activeFilterCount, hotelCountLabel, type HotelFilters } from "./hotels.format";
import { SavedHotelsBar } from "./saved-hotels-bar";
import { ANY, searchFor, showHotelsLabel } from "./search.format";
import { useDiscoveryCompare } from "./use-discovery-compare";
import { useHotelSearch, type HotelSearchStart } from "./use-hotel-search";
import { useWeddingFacts } from "./use-wedding-facts";

export interface HotelSearchPageProps {
  readonly tabBar?: ReactNode;
  readonly start: HotelSearchStart;
  readonly me: MeResponse;
}

/** Everything the page's parts share: the search, what is known of the wedding, the picks to compare. */
function useSearchPage({ start, me }: Pick<HotelSearchPageProps, "start" | "me">) {
  const { choices, change, hotels } = useHotelSearch(start);
  const { canSave } = useHotelPagePermissions();
  const facts = useWeddingFacts(me.entitlements.modules.includes("hotel_assistance"));
  const compare = useDiscoveryCompare();
  const [sheetOpen, setSheetOpen] = useState(false);
  const found =
    hotels.isPending || hotels.isError
      ? null
      : { count: hotels.items.length, hasMore: hotels.hasMore };
  const countLabel = found ? hotelCountLabel(found.count, found.hasMore) : null;
  // A choice applies at once, so what it found is spoken as well as shown (WCAG 4.1.3).
  useAnnounce(countLabel ?? undefined, Boolean(found?.count), { web: true });
  return {
    choices,
    change,
    hotels,
    canSave,
    facts,
    compare,
    sheetOpen,
    setSheetOpen,
    countLabel,
    doneLabel: showHotelsLabel(found),
    canCompare: canSave && hotels.items.length >= HOTEL_COMPARE_MIN,
    place: facts.places.find((place) => place.id === choices.place)?.name ?? null,
    /** How many are coming: what the search asks for, else what the client told AMPM. */
    guests: choices.filters.minGuestCapacity ?? facts.guests,
  };
}

type SearchPage = ReturnType<typeof useSearchPage>;

/** Switches the cards to picks for the side-by-side, and back. */
function CompareChip({ compare }: { readonly compare: HotelCompareSelection }) {
  return (
    <FilterChip
      kind="filter"
      icon={compare.comparing ? "x" : "list-checks"}
      label={compare.comparing ? "Stop comparing" : "Compare"}
      selected={compare.comparing}
      onPress={compare.comparing ? compare.exit : compare.start}
      testID="hotels-compare-toggle"
    />
  );
}

/** The switches under the photograph at a desk, with how many hotels there are and their order at the right. */
function SearchChips({ page }: { readonly page: SearchPage }) {
  const { choices, change, canCompare, compare } = page;
  const saysCount = useLayoutAt("lg");
  const setFilters = (filters: HotelFilters) => change({ filters });
  const more = MORE_FILTERS.filter(
    (field) => field.testID !== "hotel-filter-sort" && field.valueOf(choices.filters) !== ANY,
  ).length;
  return (
    <Row gap={4} align="center" justify="between" testID="hotels-toolbar">
      <HotelFilterChips filters={choices.filters} onChange={setFilters}>
        <FilterChip
          kind="filter"
          icon="sliders"
          label="More filters"
          count={more > 0 ? more : undefined}
          onPress={() => page.setSheetOpen(true)}
          testID="hotel-filters-button"
        />
        {canCompare || compare.comparing ? <CompareChip compare={compare} /> : null}
      </HotelFilterChips>
      {saysCount && page.countLabel ? (
        <Text variant="bodySmall" className="lg:text-sm">
          {`${page.countLabel}, ${orderWords(choices.filters, choices.name)}`}
        </Text>
      ) : null}
    </Row>
  );
}

interface SearchPartProps {
  readonly page: SearchPage;
  readonly linkTo: (hotelId: string) => PageLink;
}

/** A phone's page opens on the first hotel it found, with the search over its picture. */
function PhoneTop({ page, linkTo }: SearchPartProps) {
  const { choices, facts, hotels, compare, guests, canSave } = page;
  const [hotel] = compare.comparing || hotels.isPending || hotels.isError ? [] : hotels.items;
  const { tentativeDateFrom: from, tentativeDateTo: to } = facts.wedding ?? {};
  const dates = from ? withShortMonths(formatShortDayRange(from, to ?? from, new Date())) : null;
  return (
    <PhoneSearchTop
      place={page.place}
      about={searchFor(dates, choices.filters.minGuestCapacity)}
      filtersOn={activeFilterCount(choices.filters) + (choices.name.trim() ? 1 : 0)}
      onOpenFilters={() => page.setSheetOpen(true)}
      first={hotel ? { hotel, guests, link: linkTo(hotel.id), canSave } : null}
    />
  );
}

/** At a desk the place is across the window, with the search bar on it. */
function DeskTop({ page }: Pick<SearchPartProps, "page">) {
  const { choices, change, facts } = page;
  return (
    <SearchTop place={page.place}>
      <HotelSearchBar
        key={JSON.stringify([choices.place, choices.name, choices.filters])}
        choices={choices}
        facts={facts}
        onSearch={change}
      />
    </SearchTop>
  );
}

/** What the search found. */
function SearchResults({ page, linkTo, look }: SearchPartProps & Pick<HotelResultsProps, "look">) {
  return (
    <HotelResults
      hotels={page.hotels}
      linkTo={linkTo}
      guests={page.guests}
      canSave={page.canSave}
      compare={page.compare}
      filtersActive={activeFilterCount(page.choices.filters) > 0}
      onClearFilters={() => page.change({ filters: {} })}
      look={look}
      place={page.place}
    />
  );
}

/** A phone has the pick for the side by side under the hotels, where a desk has it among its switches. */
function PhoneCompare({ page }: Pick<SearchPartProps, "page">) {
  const { canCompare, compare } = page;
  return canCompare || compare.comparing ? (
    <View className="flex-row">
      <CompareChip compare={compare} />
    </View>
  ) : null;
}

/**
 * The search itself, mounted only for an account that holds hotel discovery (AHotels, AmHotels). The window decides what
 * stands over the hotels; the choices, the results and the picks to compare stay put when it changes.
 */
export function HotelSearchPage({ tabBar, start, me }: HotelSearchPageProps) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const page = useSearchPage({ start, me });
  const { places, guests } = page.facts;
  const linkTo = (id: string) => link({ pathname: "/hotels/[id]", params: { id } });
  return (
    <Screen tabBar={tabBar} width="bands" edges={isWide ? "inset" : "bleed"}>
      {isWide ? <DeskTop page={page} /> : <PhoneTop page={page} linkTo={linkTo} />}
      <Band columnClassName="gap-5 pb-8 pt-3 lg:gap-7 lg:pb-12">
        {isWide ? <SearchChips page={page} /> : null}
        <SearchResults page={page} linkTo={linkTo} look={isWide ? "cards" : "tiles"} />
        {isWide ? null : <PhoneCompare page={page} />}
        {isWide && page.canSave && !page.compare.comparing ? <SavedHotelsBar /> : null}
      </Band>
      <HotelFilterSheet
        open={page.sheetOpen}
        onClose={() => page.setSheetOpen(false)}
        choices={page.choices}
        onChange={page.change}
        basics={isWide ? undefined : { places, guests }}
        doneLabel={page.doneLabel}
      />
    </Screen>
  );
}
