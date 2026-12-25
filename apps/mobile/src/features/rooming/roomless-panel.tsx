import { useState } from "react";

import { useHomesWithoutRoom } from "@ampm/api-client";
import type { HomesWithoutRoomPage, HomeWithoutRoom } from "@ampm/core";
import { Button, Stack, Text, useLayoutAt } from "@ampm/ui";

import { householdsWords } from "@/features/guests/guests.format";
import { HomeRow, HomesPanel } from "@/features/guests/homes-panel";

import { homeLine, homeWords } from "./rooming.format";
import { useDraggable } from "./use-drag";

interface RoomlessRowProps {
  readonly home: HomeWithoutRoom;
  /** Both left out for whoever may only read. */
  readonly onPress: (() => void) | undefined;
  readonly onDrag: (() => void) | undefined;
}

function RoomlessRow({ home, onPress, onDrag }: RoomlessRowProps) {
  const ref = useDraggable(onDrag);
  return (
    <HomeRow
      ref={ref}
      title={homeWords(home)}
      line={homeLine(home)}
      onPress={onPress}
      hint="Opens the rooms they fit in"
      testID={`roomless-${home.household.id}`}
    />
  );
}

type Show = "waiting" | "not_needed";
const PARTS = {
  waiting: { title: "No room yet", none: "Nobody who comes is without a room." },
  not_needed: { title: "Sleeping elsewhere", none: "No home sleeps elsewhere." },
} as const;

interface FootProps {
  readonly show: Show;
  readonly notNeeded: number;
  readonly canPlace: boolean;
  readonly onShow: (show: Show) => void;
}

/** How to go on, and the way to the homes that need no room. */
function Foot({ show, notNeeded, canPlace, onShow }: FootProps) {
  const isDesk = useLayoutAt("lg");
  const elsewhere = `${householdsWords(notNeeded)} ${notNeeded === 1 ? "sleeps" : "sleep"} elsewhere`;
  const hint = isDesk ? "Drag a family on to a room, or tap one and pick." : "Tap one and pick.";
  return (
    <Stack gap={2}>
      {canPlace && show === "waiting" ? (
        <Text tone="muted" className="text-md">
          {hint}
        </Text>
      ) : null}
      {show === "not_needed" || notNeeded > 0 ? (
        <Button
          variant="link"
          size="sm"
          className="self-start"
          onPress={() => onShow(show === "waiting" ? "not_needed" : "waiting")}
          testID="roomless-elsewhere"
        >
          {show === "waiting" ? elsewhere : "Back to those without a room"}
        </Button>
      ) : null}
    </Stack>
  );
}

export interface RoomlessPanelProps {
  readonly projectId: string;
  readonly counts: HomesWithoutRoomPage["counts"] | undefined;
  /** Opens the rooms a home fits in; left out for whoever may only read. */
  readonly onPick?: ((home: HomeWithoutRoom) => void) | undefined;
  /** A home the mouse began to drag, for the room it is let go on. */
  readonly onDrag?: ((home: HomeWithoutRoom) => void) | undefined;
}

/**
 * The homes that come and have no room yet, by name (Admin-Rooms, D-383), with what each wishes: tap one to pick its
 * room, or with a mouse drag it on to one.
 *
 *   <RoomlessPanel projectId={projectId} counts={counts} onPick={place} onDrag={hold} />
 */
export function RoomlessPanel({ projectId, counts, onPick, onDrag }: RoomlessPanelProps) {
  const [show, setShow] = useState<Show>("waiting");
  const [search, setSearch] = useState("");
  const asked = { show, ...(search ? { search } : {}) };
  const homes = useHomesWithoutRoom(projectId, asked, { keepPreviousData: true });
  return (
    <HomesPanel
      {...PARTS[show]}
      {...{ homes, search }}
      count={show === "waiting" ? counts?.guests : undefined}
      onSearch={setSearch}
      row={(home) => (
        <RoomlessRow
          key={home.household.id}
          home={home}
          onPress={onPick && (() => onPick(home))}
          onDrag={onDrag && (() => onDrag(home))}
        />
      )}
      testID="roomless"
    >
      <Foot
        show={show}
        notNeeded={counts?.notNeeded ?? 0}
        canPlace={onPick !== undefined}
        onShow={setShow}
      />
    </HomesPanel>
  );
}
