import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";

import { HOTEL_COMPARE_MIN, type MeResponse } from "@ampm/core";
import { FilterChip, Link, Row, Screen, Stack, Text, useAnnounce } from "@ampm/ui";

import { DiscoveryTabs } from "@/navigation/discovery-tabs";
import { useWindowClass } from "@/navigation/use-window-class";

import { useHotelPagePermissions } from "./hotel-actions";
import type { HotelCompareSelection } from "./hotel-compare-select";
import { HotelFilterChips } from "./hotel-filter-chips";
import { MORE_FILTERS, sortLabel } from "./hotel-filter-fields";
import { HotelFilterSheet } from "./hotel-filter-sheet";
import { HotelResults } from "./hotel-results";
import { HotelSearchBar } from "./hotel-search-bar";
import { HotelSearchHeader } from "./hotel-search-header";
import { activeFilterCount, hotelCountLabel, type HotelFilters } from "./hotels.format";
import { ANY, showHotelsLabel } from "./search.format";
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

/** The switches under the title: on one sideways line on a phone, with the order beside them at a desk. */
function SearchChips({ page, isWide }: { readonly page: SearchPage; readonly isWide: boolean }) {
  const { choices, change, canSave, canCompare, compare, facts } = page;
  const setFilters = (filters: HotelFilters) => change({ filters });
  const more = MORE_FILTERS.filter(
    (field) => field.testID !== "hotel-filter-sort" && field.valueOf(choices.filters) !== ANY,
  ).length;
  const chips = (
    <HotelFilterChips
      filters={choices.filters}
      onChange={setFilters}
      canSave={canSave}
      guests={isWide ? undefined : facts.guests}
      scrolls={!isWide}
    >
      {canCompare || compare.comparing ? <CompareChip compare={compare} /> : null}
      {isWide ? (
        <FilterChip
          kind="filter"
          icon="sliders"
          label="More filters"
          count={more > 0 ? more : undefined}
          onPress={() => page.setSheetOpen(true)}
          testID="hotel-filters-button"
        />
      ) : null}
    </HotelFilterChips>
  );
  if (!isWide) return chips;
  return (
    <Row gap={4} align="center" justify="between" testID="hotels-toolbar">
      {chips}
      <Text weight="semibold" tone="muted">
        {sortLabel(choices.filters)}
      </Text>
    </Row>
  );
}

/** What stands over the hotels: a phone's title and round buttons, or a desk's pages and search bar. */
function SearchTop({ page, isWide }: { readonly page: SearchPage; readonly isWide: boolean }) {
  const { choices, change, facts } = page;
  const router = useRouter();
  const title = page.place ?? "Hotels";
  if (!isWide)
    return (
      <HotelSearchHeader
        title={title}
        dates={facts.dates}
        guests={choices.filters.minGuestCapacity}
        count={page.countLabel}
        filtersOn={activeFilterCount(choices.filters) + (choices.name.trim() ? 1 : 0)}
        onOpenPlaces={() => router.push("/hotels/destinations")}
        onOpenFilters={() => page.setSheetOpen(true)}
      />
    );
  return (
    <Stack gap={4.5}>
      <DiscoveryTabs current="search" />
      {/* The search bar leads the page; the heading is for screen readers and the page's outline. */}
      <Text accessibilityRole="header" className="native:hidden web:sr-only">
        {title}
      </Text>
      <HotelSearchBar
        key={JSON.stringify([choices.place, choices.name, choices.filters])}
        choices={choices}
        facts={facts}
        onSearch={change}
      />
    </Stack>
  );
}

/** What the search found, and the way to the hotels already saved. */
function SearchResults({ page }: { readonly page: SearchPage }) {
  const router = useRouter();
  return (
    <>
      <HotelResults
        hotels={page.hotels}
        onOpen={(id) => router.push({ pathname: "/hotels/[id]", params: { id } })}
        guests={page.guests}
        canSave={page.canSave}
        compare={page.compare}
        filtersActive={activeFilterCount(page.choices.filters) > 0}
        onClearFilters={() => page.change({ filters: {} })}
      />
      {page.canSave ? (
        <Link href="/hotels/saved" variant="standalone" testID="saved-hotels-link">
          Your saved hotels
        </Link>
      ) : null}
    </>
  );
}

/**
 * The search itself, mounted only for an account that holds hotel discovery. The window decides what
 * stands over the hotels; the choices, the results and the picks to compare stay put when it changes.
 */
export function HotelSearchPage({ tabBar, start, me }: HotelSearchPageProps) {
  const { isWide } = useWindowClass();
  const page = useSearchPage({ start, me });
  const { places, guests } = page.facts;
  return (
    <Screen
      tabBar={tabBar}
      width="split"
      header={
        <Stack gap={3.5}>
          <SearchTop page={page} isWide={isWide} />
          <SearchChips page={page} isWide={isWide} />
        </Stack>
      }
    >
      <SearchResults page={page} />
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
