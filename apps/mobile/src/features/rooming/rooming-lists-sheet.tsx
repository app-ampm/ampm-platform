import { useRoomingLists } from "@ampm/api-client";
import { SectionError, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { HotelListPart } from "./hotel-list-part";

export interface RoomingListsSheetProps {
  readonly projectId: string;
  readonly isOpen: boolean;
  /** Download one, and write down that the hotel has it. */
  readonly canTake: boolean;
  readonly onClose: () => void;
}

const TITLE = "List for the hotel";

function Lists({ projectId, isOpen, canTake, onClose }: RoomingListsSheetProps) {
  const { data, isError, error, refetch } = useRoomingLists(projectId, { enabled: isOpen });
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-40 w-full" testID="lists-loading" />;
  return (
    <Stack gap={6}>
      <Text tone="muted">
        The confirmed rooms, with the guests’ names, their nights and the kind of room. Nothing else
        of a guest is on it.
      </Text>
      {data.hotels.map((list) => (
        <HotelListPart
          key={list.hotel.id}
          {...{ projectId, list, canTake }}
          isNamed={data.hotels.length > 1}
          onDone={onClose}
        />
      ))}
    </Stack>
  );
}

/**
 * The rooming list each hotel of the wedding gets (TW-55, AC-30.4, D-385), over the board. It is read each time the
 * sheet opens.
 *
 *   <RoomingListsSheet {...{ projectId, isOpen, canTake }} onClose={close} />
 */
export function RoomingListsSheet(props: RoomingListsSheetProps) {
  return (
    <Sheet open={props.isOpen} onClose={props.onClose} title={TITLE} testID="lists-sheet">
      <Lists {...props} />
    </Sheet>
  );
}
