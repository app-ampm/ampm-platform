import type { ReactNode } from "react";
import { Pressable } from "react-native";

import { formatShortDay, type SavedHotelView } from "@ampm/core";
import { Card, cn, Stack, Text, type PageLink, pagePress, pressableRowStyles } from "@ampm/ui";
import { focusRingStyles } from "@ampm/ui/styles";

import { HotelCardBody } from "./hotel-card-body";
import { SavedHotelActions } from "./saved-hotel-actions";
import { savedHotelLabel } from "./use-saved-hotel-controls";

export interface SavedHotelCardProps {
  readonly item: SavedHotelView;
  /** How many guests are coming, so the card says whether they fit. */
  readonly guests: number | null;
  /** The hotel's page, which its picture and words open. */
  readonly link: PageLink;
  /** Opens the screen's note sheet for this entry (the screen holds it, so it outlives this card). */
  readonly onEditNote: () => void;
  /** While picking hotels to compare, the pick takes the place of the note and remove buttons. */
  readonly comparePick?: ReactNode;
}

/**
 * One hotel the client kept: the search's paper card, opening the hotel, with the client's own note
 * (B15) under a rule and the buttons that change it. The buttons stand beside the pressable hotel,
 * never inside it.
 */
export function SavedHotelCard({
  item,
  guests,
  link,
  onEditNote,
  comparePick,
}: SavedHotelCardProps) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="grow md:rounded-2xl md:p-3.5"
      testID={`saved-card-${item.hotel.id}`}
    >
      <Pressable
        accessibilityLabel={savedHotelLabel(item)}
        {...pagePress(link)}
        className={cn(
          "grow overflow-hidden rounded-xl md:flex-row md:gap-4 md:rounded",
          pressableRowStyles,
          focusRingStyles,
        )}
      >
        <HotelCardBody hotel={item.hotel} guests={guests} />
      </Pressable>
      <Stack
        gap={2}
        className="mx-4 border-t border-subtle pb-2.5 pt-2.5 md:mx-1.5 md:mt-3.5 md:pb-0"
      >
        <Text tone={item.note ? "body" : "muted"} className="text-md">
          {item.note ?? `Saved ${formatShortDay(item.savedAt, new Date())}`}
        </Text>
        {comparePick ?? <SavedHotelActions item={item} onEditNote={onEditNote} />}
      </Stack>
    </Card>
  );
}
