import { useState } from "react";

import { useAddWeddingHotel } from "@ampm/api-client";
import type { WeddingHotel, WeddingProjectStaffView } from "@ampm/core";
import { Button, Sheet, Stack, Text } from "@ampm/ui";

import { HotelRoleField, PlaceNotesField } from "./hotel-role-fields";
import { HotelSearch } from "./hotel-search";
import { ChosenRecord } from "./record-search";
import { useSheetChange } from "./use-sheet-change";
import type { NamedRecord } from "./wedding-form";
import { likelyRole, roleNote } from "./wedding-places.format";

const HOTEL_FIELD = "place-hotel";

interface AddHotelProps {
  readonly wedding: WeddingProjectStaffView;
  /** The hotels on the wedding already. */
  readonly hotels: readonly WeddingHotel[];
  readonly onClose: () => void;
}

interface HotelFieldProps extends Pick<AddHotelProps, "wedding" | "hotels"> {
  readonly hotel: NamedRecord | null;
  readonly onChange: (hotel: NamedRecord | null) => void;
  readonly errorText: string | undefined;
}

function HotelField({ wedding, hotels, hotel, onChange, errorText }: HotelFieldProps) {
  if (hotel) {
    return (
      <ChosenRecord
        label="Hotel"
        name={hotel.name}
        onChange={() => onChange(null)}
        testID={HOTEL_FIELD}
      />
    );
  }
  return (
    <HotelSearch
      place={wedding.destination?.id ?? null}
      except={hotels.map((each) => each.hotel.id)}
      onChoose={onChange}
      errorText={errorText}
      required
      testID={HOTEL_FIELD}
    />
  );
}

/** The choices and their button together: both are gone with the sheet, so each opening starts empty. */
function AddHotelBody({ wedding, hotels, onClose }: AddHotelProps) {
  const [hotel, setHotel] = useState<NamedRecord | null>(null);
  const [role, setRole] = useState(() => likelyRole(hotels));
  const [notes, setNotes] = useState("");
  const [isTried, setIsTried] = useState(false);
  const add = useAddWeddingHotel(wedding.id);
  const change = useSheetChange(onClose);
  const submit = (): void => {
    if (!hotel) return setIsTried(true);
    change(add, { hotelId: hotel.id, role, notes: notes.trim() || null }, () => ({
      title: `${hotel.name} is on this wedding`,
      tone: "success",
    }));
  };
  return (
    <Stack gap={4}>
      <Text>The family can look at its page from then on, even without a plan.</Text>
      <HotelField
        wedding={wedding}
        hotels={hotels}
        hotel={hotel}
        onChange={setHotel}
        errorText={isTried ? "Choose the hotel" : undefined}
      />
      <HotelRoleField role={role} onChange={setRole} note={roleNote(role, hotels)} />
      <PlaceNotesField value={notes} onChange={setNotes} />
      <Button fullWidth loading={add.isPending} onPress={submit} testID="hotel-submit">
        Add the hotel
      </Button>
    </Stack>
  );
}

/**
 * Put a hotel on a wedding, and say what it is for (D-311): the hotels of the wedding's place first, any
 * other by its name.
 *
 *   <AddHotelSheet wedding={wedding} hotels={places.hotels} open={isAdding} onClose={close} />
 */
export function AddHotelSheet({ open, ...props }: AddHotelProps & { readonly open: boolean }) {
  return (
    <Sheet open={open} onClose={props.onClose} title="Add a hotel" testID="add-hotel">
      {open ? <AddHotelBody {...props} /> : null}
    </Sheet>
  );
}
