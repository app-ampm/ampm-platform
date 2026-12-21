import { useRouter } from "expo-router";
import { useState } from "react";

import { useHotels } from "@ampm/api-client";
import { Button, Card, ChoiceRow, Input, Select, useDebouncedValue } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { fromMinimum, toMinimum } from "./hotel-filter-fields";
import { ANY, guestOptions, showHotelsLabel } from "./search.format";
import { searchQuery, type HotelSearchChoices } from "./use-hotel-search";
import type { WeddingFacts } from "./use-wedding-facts";

export interface HotelSearchBarProps {
  readonly choices: HotelSearchChoices;
  readonly facts: WeddingFacts;
  /** Runs the search with the bar's choices. */
  readonly onSearch: (next: HotelSearchChoices) => void;
}

/** How many hotels a search would show, before it runs; it also has them ready for the page. */
function useFoundLabel(choices: HotelSearchChoices): string {
  const name = useDebouncedValue(choices.name);
  const hotels = useHotels(searchQuery({ ...choices, name }));
  if (hotels.isPending || hotels.isError) return showHotelsLabel(null);
  return showHotelsLabel({ count: hotels.items.length, hasMore: hotels.hasMore });
}

interface DraftFieldProps {
  readonly draft: HotelSearchChoices;
  readonly facts: WeddingFacts;
  readonly onDraft: (next: HotelSearchChoices) => void;
}

/** Where: any place AMPM has hotels in, or anywhere. */
function PlaceField({ draft, facts, onDraft }: DraftFieldProps) {
  return (
    <Select
      look="bar"
      label="Place"
      leadingIcon="map-pin"
      value={draft.place}
      options={[
        { value: ANY, label: "Anywhere" },
        ...facts.places.map(({ id, name }) => ({ value: id, label: name })),
      ]}
      onChange={(place) => onDraft({ ...draft, place })}
      testID="hotel-search-place"
    />
  );
}

/** The wedding's dates, which are the wedding's to change: this opens its details. */
function DatesField({ dates }: { readonly dates: string }) {
  const router = useRouter();
  return (
    <ChoiceRow
      look="bar"
      icon="calendar"
      label="Dates"
      value={dates}
      onPress={() => router.push("/portal/wedding/details")}
      accessibilityHint="Opens your wedding’s details"
      testID="hotel-search-dates"
    />
  );
}

/** How many are coming: the round steps, and the number the client told AMPM. */
function GuestsField({ draft, facts, onDraft }: DraftFieldProps) {
  const guests = draft.filters.minGuestCapacity;
  return (
    <Select
      look="bar"
      label="Guests"
      leadingIcon="users"
      value={fromMinimum(guests)}
      options={guestOptions(facts.guests ?? guests ?? null)}
      onChange={(next) =>
        onDraft({ ...draft, filters: { ...draft.filters, minGuestCapacity: toMinimum(next) } })
      }
      testID="hotel-filter-capacity"
    />
  );
}

/**
 * The search at a desk (Portal-Search): the place, the wedding's dates, the guests and a hotel's name in
 * one paper bar. The gold button counts what they would find as they change, and shows it when pressed.
 * Give it a `key` of the page's choices, so it starts again from them when they change elsewhere.
 *
 *   <HotelSearchBar choices={choices} facts={facts} onSearch={change} />
 */
export function HotelSearchBar({ choices, facts, onSearch }: HotelSearchBarProps) {
  const { isDesktop } = useWindowClass();
  const [draft, setDraft] = useState(choices);
  const label = useFoundLabel(draft);
  const search = () => onSearch(draft);
  return (
    <Card
      tone="paper"
      padding="none"
      className="flex-row items-center gap-1 p-2 md:rounded-full"
      testID="hotel-search-bar"
    >
      <PlaceField draft={draft} facts={facts} onDraft={setDraft} />
      {isDesktop && facts.dates ? <DatesField dates={facts.dates} /> : null}
      <GuestsField draft={draft} facts={facts} onDraft={setDraft} />
      <Input
        look="bar"
        label="Hotel’s name"
        leadingIcon="search"
        placeholder="Any hotel"
        value={draft.name}
        onChangeText={(name) => setDraft({ ...draft, name })}
        onSubmitEditing={search}
        returnKeyType="search"
        className="min-w-0 flex-1"
        testID="hotel-search-name"
      />
      <Button size="lg" onPress={search} className="self-center" testID="hotel-search-show">
        {label}
      </Button>
    </Card>
  );
}
