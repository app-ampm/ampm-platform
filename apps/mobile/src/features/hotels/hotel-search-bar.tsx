import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useHotels } from "@ampm/api-client";
import { Button, ChoiceRow, Input, Select, useDebouncedValue } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";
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
      label="Where"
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
  const link = usePageLink();
  return (
    <ChoiceRow
      look="bar"
      label="Nights"
      value={dates}
      {...link("/portal/wedding/details")}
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
      value={fromMinimum(guests)}
      options={guestOptions(facts.guests ?? guests ?? null)}
      onChange={(next) =>
        onDraft({ ...draft, filters: { ...draft.filters, minGuestCapacity: toMinimum(next) } })
      }
      testID="hotel-filter-capacity"
    />
  );
}

/** One field of the bar, with the faint line that parts it from the next. */
function BarPart({ children }: { readonly children: ReactNode }) {
  return (
    <View className="min-w-0 grow basis-40 flex-row items-center border-r border-subtle px-2 py-2.5">
      {children}
    </View>
  );
}

/**
 * The search at a desk (AHotels): the place, the wedding's nights, the guests and a hotel's name in one dark bar over the
 * photograph. The gold button at its end counts what they would find as they change, and shows it when pressed.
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
    <View
      className="flex-row items-stretch rounded border border-strong bg-surface/85"
      testID="hotel-search-bar"
    >
      <BarPart>
        <PlaceField draft={draft} facts={facts} onDraft={setDraft} />
      </BarPart>
      {isDesktop && facts.dates ? (
        <BarPart>
          <DatesField dates={facts.dates} />
        </BarPart>
      ) : null}
      <BarPart>
        <GuestsField draft={draft} facts={facts} onDraft={setDraft} />
      </BarPart>
      <BarPart>
        <Input
          look="bar"
          label="Hotel’s name"
          placeholder="Any hotel"
          value={draft.name}
          onChangeText={(name) => setDraft({ ...draft, name })}
          onSubmitEditing={search}
          returnKeyType="search"
          className="min-w-0 flex-1"
          testID="hotel-search-name"
        />
      </BarPart>
      <Button onPress={search} className="self-stretch px-5 lg:px-8" testID="hotel-search-show">
        {label}
      </Button>
    </View>
  );
}
