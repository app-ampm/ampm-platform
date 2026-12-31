import { ROOM_NUMBER_MAX, type RoomOnBoard } from "@ampm/core";
import { Button, Input, Sheet, Stack } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";
import { stayLine } from "@/features/wedding-rooms/rooms.format";

import { GIVES_KEY } from "./room-desk.format";
import { placeWords } from "./rooming.format";
import { useRoomDesk } from "./use-room-desk";

export interface RoomCheckInSheetProps {
  readonly projectId: string;
  /** The room whose guests stand at the desk; null while the sheet is closed. */
  readonly room: RoomOnBoard | null;
  readonly onClose: () => void;
}

const draftFrom = (room: RoomOnBoard | null) => ({ number: room?.number ?? "" });

/** Who stands at the desk, and what they were promised. */
const factsOf = (room: RoomOnBoard) => [
  { key: "who", label: "Who", value: room.people.map(({ name }) => name).join(", ") },
  { key: "room", label: "Room", value: placeWords(room) },
  { key: "nights", label: "Nights", value: stayLine(room) },
];

/**
 * The guests of a room get its key (ACheckIn, TW-56, D-423): who they are, and the number the hotel gives them, which it
 * often says only now. Ivory, for it asks for one yes.
 *
 *   <RoomCheckInSheet projectId={projectId} room={atDesk} onClose={close} />
 */
export function RoomCheckInSheet({ projectId, room, onClose }: RoomCheckInSheetProps) {
  const isOpen = room !== null;
  const shown = useLast(room);
  const { draft, patch } = useSheetDraft(isOpen, useAtOpening(isOpen, room), draftFrom);
  const { move, numberFault, isPending } = useRoomDesk(projectId, onClose);
  if (!shown) return null;
  const submit = (): void => {
    if (isOpen) move(shown, GIVES_KEY, textOrNull(withoutNul(draft.number)) ?? undefined);
  };
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      tone="ivory"
      title="Check them in"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="check-in-save">
          They have the key
        </Button>
      }
      testID="check-in-sheet"
    >
      <Stack gap={4.5}>
        <FactRows items={factsOf(shown)} isNarrow />
        <Input
          label="Room number"
          value={draft.number}
          onChangeText={(number) => patch({ number })}
          placeholder="e.g. 214"
          helpText="The hotel gave another number? Change it before you press."
          maxLength={ROOM_NUMBER_MAX}
          errorText={numberFault}
          onSubmitEditing={submit}
          testID="check-in-number"
        />
      </Stack>
    </Sheet>
  );
}
