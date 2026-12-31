import { useMemo, useState } from "react";

import { useHouseholdRooms, useSetHouseholdStay } from "@ampm/api-client";
import type { Household, HouseholdRooms } from "@ampm/core";
import { Button, Input, Select, Sheet, Stack, Text } from "@ampm/ui";

import type { FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";
import { optionsOf } from "@/features/guests/guests.format";
import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { usePageLink } from "@/navigation/use-page-link";

import { HomeRooms } from "./home-rooms";
import { NEED_WORDS, noRoomWords } from "./room-facts";
import { roomingHref } from "./rooming.format";

const TITLE = "Where they sleep";
const WISHES_MAX = 500;

export interface HouseholdRoomsPanelProps {
  readonly household: Pick<Household, "id" | "projectId" | "name">;
  /** Put people in rooms, and write down what they asked for. */
  readonly canWrite: boolean;
}

interface StaySheetProps extends Pick<HouseholdRoomsPanelProps, "household"> {
  readonly rooms: HouseholdRooms;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const draftFrom = ({ needsRoom, wishes }: Pick<HouseholdRooms, "needsRoom" | "wishes">) => ({
  needsRoom,
  wishes: wishes ?? "",
});

function useStayForm({ household, rooms, isOpen, onClose }: StaySheetProps) {
  const { needsRoom, wishes } = useAtOpening(isOpen, rooms);
  const source = useMemo(() => ({ needsRoom, wishes }), [needsRoom, wishes]);
  const { draft, patch } = useSheetDraft(isOpen, source, draftFrom);
  const save = useSetHouseholdStay(household.projectId);
  const send = useSheetChange(onClose);
  const submit = (): void => {
    if (save.isPending) return;
    const stay = { needsRoom: draft.needsRoom, wishes: textOrNull(withoutNul(draft.wishes)) };
    send(save, { householdId: household.id, stay }, () => ({ title: "Saved", tone: "success" }));
  };
  return { draft, patch, submit, isPending: save.isPending };
}

/** Whether a household wants a room of the wedding's, and what it asked for. */
function StaySheet(props: StaySheetProps) {
  const { draft, patch, submit, isPending } = useStayForm(props);
  return (
    <Sheet
      open={props.isOpen}
      onClose={props.onClose}
      title={TITLE}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="stay-save">
          Save
        </Button>
      }
      testID="stay-sheet"
    >
      <Stack gap={4}>
        <Select
          label="A room at the hotel"
          value={draft.needsRoom}
          options={optionsOf(NEED_WORDS)}
          onChange={(needsRoom) => patch({ needsRoom })}
          testID="stay-needs-room"
        />
        <Input
          label="What they asked for"
          multiline
          value={draft.wishes}
          onChangeText={(wishes) => patch({ wishes })}
          placeholder="e.g. Two double beds, away from the lift"
          helpText="It stands beside them on the rooms page"
          maxLength={WISHES_MAX}
          testID="stay-wishes"
        />
      </Stack>
    </Sheet>
  );
}

function EditStay({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="edit"
      onPress={onPress}
      accessibilityLabel="What they said of where they stay"
      testID="stay-edit"
    />
  );
}

function RoomsRead({
  household,
  canWrite,
  rooms,
}: HouseholdRoomsPanelProps & { readonly rooms: HouseholdRooms }) {
  const [isOpen, setOpen] = useState(false);
  const link = usePageLink();
  const wishes: readonly FactRow[] = rooms.wishes
    ? [{ key: "wishes", label: "They asked for", value: rooms.wishes }]
    : [];
  return (
    <Panel
      title={TITLE}
      trailing={canWrite ? <EditStay onPress={() => setOpen(true)} /> : undefined}
      testID="household-rooms"
    >
      {rooms.rooms.length === 0 ? <Text tone="muted">{noRoomWords(rooms)}</Text> : null}
      <HomeRooms projectId={household.projectId} rooms={rooms.rooms} more={wishes} />
      <Button
        variant="link"
        size="sm"
        className="self-start"
        {...link(roomingHref(household.projectId))}
        testID="household-rooms-board"
      >
        See the rooms
      </Button>
      <StaySheet
        household={household}
        rooms={rooms}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      />
    </Panel>
  );
}

/**
 * Where a household sleeps (TW-51, D-383): its rooms with who is in each, whether it needs one and what it asked for.
 *
 *   {rooms.canRead ? <HouseholdRoomsPanel household={household} canWrite={rooms.canWrite} /> : null}
 */
export function HouseholdRoomsPanel({ household, canWrite }: HouseholdRoomsPanelProps) {
  const rooms = useHouseholdRooms(household.projectId, household.id);
  return (
    <PartGate title={TITLE} query={rooms} testID="household-rooms">
      {(read) => <RoomsRead household={household} canWrite={canWrite} rooms={read} />}
    </PartGate>
  );
}
