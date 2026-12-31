import { Pressable, View } from "react-native";

import type { SavedHotelView } from "@ampm/core";
import {
  Button,
  Card,
  cn,
  FilterChip,
  pagePress,
  pressableRowStyles,
  Text,
  type PageLink,
} from "@ampm/ui";
import { focusRingStyles } from "@ampm/ui/styles";

import { HotelPhoto } from "./hotel-photo";
import { destinationLabel } from "./hotels.format";
import { savedHotelLabel, useSavedHotelRemoval } from "./use-saved-hotel-controls";
import type { SavedPicks } from "./use-saved-picks";

export interface SavedHotelCardProps {
  readonly item: SavedHotelView;
  /** The hotel's page, which its picture and words open. */
  readonly link: PageLink;
  /** Opens the screen's note sheet for this entry (the screen holds it, so it outlives this card). */
  readonly onEditNote: () => void;
  /** Which hotels stand side by side; absent where there is nothing to compare. */
  readonly picks: SavedPicks | undefined;
}

/** Whether this hotel is one of those side by side, and its note; each spoken name carries the hotel (WCAG 2.4.4). */
function SavedFoot({ item, onEditNote, picks }: Omit<SavedHotelCardProps, "link">) {
  const { hotel, note } = item;
  const isPicked = picks?.isPicked(hotel.id) ?? false;
  const noteWords = note ? "Edit note" : "Add a note";
  return (
    <View className="mx-5.5 flex-row flex-wrap items-center justify-between gap-3 border-t border-subtle pb-3 pt-1.5">
      {picks ? (
        <FilterChip
          kind="filter"
          label="Compare"
          accessibilityLabel={`Compare ${hotel.name}`}
          selected={isPicked}
          disabled={!isPicked && !picks.hasRoom}
          onPress={() => picks.toggle(hotel.id)}
          testID={`compare-select-${hotel.id}`}
        />
      ) : null}
      <Button
        variant="link"
        onPress={onEditNote}
        accessibilityLabel={`${noteWords} for ${hotel.name}`}
      >
        {noteWords}
      </Button>
    </View>
  );
}

/** The heart over the picture, filled: pressing it takes the hotel off the list. */
function RemoveHeart({ item }: Pick<SavedHotelCardProps, "item">) {
  const removal = useSavedHotelRemoval(item);
  return (
    <Button
      variant="here"
      size="sm"
      icon="heart"
      iconFilled
      loading={removal.removing}
      onPress={removal.remove}
      accessibilityLabel={`Remove ${item.hotel.name} from your saved hotels`}
      className="absolute right-3 top-3"
    />
  );
}

/**
 * One hotel the client kept (ASaved): its picture and name, which open it, the client's own note (B15), and under a rule
 * whether it is one of those side by side. The buttons stand beside the pressable hotel, never inside it.
 */
export function SavedHotelCard({ item, link, onEditNote, picks }: SavedHotelCardProps) {
  const { hotel, note } = item;
  return (
    <Card
      tone="paper"
      padding="none"
      className="grow overflow-hidden"
      testID={`saved-card-${hotel.id}`}
    >
      <Pressable
        accessibilityLabel={savedHotelLabel(item)}
        {...pagePress(link)}
        className={cn("grow", pressableRowStyles, focusRingStyles)}
      >
        <HotelPhoto hotel={hotel} className="h-40 w-full rounded-none lg:h-56" />
        <View className="gap-3.5 px-5.5 py-5">
          <View className="gap-1">
            <Text variant="heading">{hotel.name}</Text>
            <Text variant="bodySmall" className="lg:text-sm">
              {destinationLabel(hotel.destination)}
            </Text>
          </View>
          <Text tone={note ? "primary" : "muted"} className="text-md">
            {note ?? "No note yet"}
          </Text>
        </View>
      </Pressable>
      <SavedFoot item={item} onEditNote={onEditNote} picks={picks} />
      <RemoveHeart item={item} />
    </Card>
  );
}
