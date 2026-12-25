import { useState } from "react";

import { useRemoveWeddingHotel, useUpdateWeddingHotel } from "@ampm/api-client";
import type { WeddingHotel, WeddingProjectStaffView } from "@ampm/core";
import { Button, FormArea, Sheet, Stack } from "@ampm/ui";

import { changedEntries } from "@/features/hotels-admin/hotel-form-fields";

import { ChangeStep } from "./change-step";
import { HotelRoleField, PlaceNotesField } from "./hotel-role-fields";
import { useLast } from "./use-last";
import { useSheetChange } from "./use-sheet-change";
import { roleNote } from "./wedding-places.format";

interface HotelPlaceProps {
  readonly wedding: WeddingProjectStaffView;
  readonly hotels: readonly WeddingHotel[];
  readonly place: WeddingHotel;
  readonly onClose: () => void;
}

/** What it is for and the team's note, saved together; only what changed is sent. */
function HotelDetails({ wedding, hotels, place, onClose }: HotelPlaceProps) {
  const [role, setRole] = useState(place.role);
  const [notes, setNotes] = useState(place.notes ?? "");
  const update = useUpdateWeddingHotel(wedding.id);
  const change = useSheetChange(onClose);
  const save = (): void => {
    const { role: roleBefore, notes: notesBefore } = place;
    const body = changedEntries(
      { role, notes: notes.trim() || null },
      { role: roleBefore, notes: notesBefore },
    );
    if (Object.keys(body).length === 0) return onClose();
    change(update, { placeId: place.id, body }, () => ({
      title: `${place.hotel.name} is saved`,
      tone: "success",
    }));
  };
  return (
    <FormArea gap={4}>
      <HotelRoleField role={role} onChange={setRole} note={roleNote(role, hotels, place)} />
      <PlaceNotesField value={notes} onChange={setNotes} />
      <Button fullWidth loading={update.isPending} onPress={save} testID="hotel-save">
        Save
      </Button>
    </FormArea>
  );
}

function TakeOff({ wedding, place, onClose }: Omit<HotelPlaceProps, "hotels">) {
  const remove = useRemoveWeddingHotel(wedding.id);
  const change = useSheetChange(onClose);
  return (
    <ChangeStep
      label="Take it off the wedding"
      what="It leaves the family’s list too. Enquiries already made to it stay."
      isDestructive
      isLoading={remove.isPending}
      onPress={() =>
        change(remove, place.id, () => ({
          title: `${place.hotel.name} is off this wedding`,
          tone: "success",
        }))
      }
      testID="hotel-remove"
    />
  );
}

export interface HotelPlaceSheetProps extends Omit<HotelPlaceProps, "place"> {
  /** Null while the sheet is closed. */
  readonly place: WeddingHotel | null;
}

/**
 * Change what a hotel is to a wedding and what the team notes of it, or take it off (D-311).
 *
 *   <HotelPlaceSheet wedding={wedding} hotels={hotels} place={changing} onClose={close} />
 */
export function HotelPlaceSheet({ place, ...props }: HotelPlaceSheetProps) {
  const shown = useLast(place);
  return (
    <Sheet
      open={place !== null}
      onClose={props.onClose}
      title={shown?.hotel.name ?? ""}
      testID="hotel-place"
    >
      {shown ? (
        // Keyed by the opening, so what was typed and not saved is gone with the sheet.
        <Stack key={place ? shown.id : "closing"} gap={6}>
          <HotelDetails {...props} place={shown} />
          <TakeOff {...props} place={shown} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
