import { ROOM_NUMBER_MAX, type RoomOnBoard } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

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

function Whose({ room }: { readonly room: RoomOnBoard }) {
  return (
    <Stack gap={1}>
      <Text weight="bold">{room.people.map(({ name }) => name).join(", ")}</Text>
      <Text tone="muted">{`${placeWords(room)}. ${stayLine(room)}`}</Text>
    </Stack>
  );
}

/**
 * The guests of a room get its key (TW-56, D-423): who they are, and the number the hotel gives them, which it often
 * says only now.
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
      title="Check them in"
      footer={
        <Button fullWidth icon="key" loading={isPending} onPress={submit} testID="check-in-save">
          They have the key
        </Button>
      }
      testID="check-in-sheet"
    >
      <Stack gap={4}>
        <Whose room={shown} />
        <Input
          label="Room number"
          value={draft.number}
          onChangeText={(number) => patch({ number })}
          placeholder="e.g. 214"
          helpText="As the hotel’s desk gives it"
          maxLength={ROOM_NUMBER_MAX}
          errorText={numberFault}
          onSubmitEditing={submit}
          testID="check-in-number"
        />
      </Stack>
    </Sheet>
  );
}
