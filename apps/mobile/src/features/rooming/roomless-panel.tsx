import { useState } from "react";

import { useHomesWithoutRoom } from "@ampm/api-client";
import type { HomesWithoutRoomPage, HomeWithoutRoom } from "@ampm/core";
import { Button, SectionError, Stack, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { householdsWords } from "@/features/guests/guests.format";

import { HomesToDo, HomeToDoRow } from "./homes-to-do";
import { homeLine, homeWords } from "./rooming.format";
import { useDraggable } from "./use-drag";

/** So many first, that what is wrong with the rooms stands near them; the others at a press. */
const AT_FIRST = 8;

interface RoomlessRowProps {
  readonly home: HomeWithoutRoom;
  /** Both left out for whoever may only read. */
  readonly onPress: (() => void) | undefined;
  readonly onDrag: (() => void) | undefined;
}

function RoomlessRow({ home, onPress, onDrag }: RoomlessRowProps) {
  const ref = useDraggable(onDrag);
  return (
    <HomeToDoRow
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
  const hint = isDesk
    ? "Drag a name onto a room, or press it and choose one."
    : "Press a name and choose a room.";
  return (
    <Stack gap={1}>
      {canPlace && show === "waiting" ? (
        <Text tone="muted" className="text-sm">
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

/** "No room yet, 12": how many people wait, whatever is searched for. */
const titleOf = (show: Show, guests: number | undefined): string =>
  show === "waiting" && guests ? `${PARTS.waiting.title}, ${guests}` : PARTS[show].title;

/**
 * The homes that come and have no room yet, by name (ARooming, D-383), with what each wishes: press one to pick its
 * room, or with a mouse drag it on to one.
 *
 *   <RoomlessPanel projectId={projectId} counts={counts} onPick={place} onDrag={hold} />
 */
export function RoomlessPanel({ projectId, counts, onPick, onDrag }: RoomlessPanelProps) {
  const [show, setShow] = useState<Show>("waiting");
  const [search, setSearch] = useState("");
  const asked = { show, ...(search ? { search } : {}) };
  const homes = useHomesWithoutRoom(projectId, asked, { keepPreviousData: true });
  if (homes.isError) {
    return <SectionError title={PARTS[show].title} error={homes.error} onRetry={homes.refetch} />;
  }
  return (
    <Panel title={titleOf(show, counts?.guests)} testID="roomless">
      <HomesToDo
        {...{ homes, search }}
        none={PARTS[show].none}
        atFirst={AT_FIRST}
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
      />
      <Foot
        show={show}
        notNeeded={counts?.notNeeded ?? 0}
        canPlace={onPick !== undefined && homes.items.length > 0}
        onShow={setShow}
      />
    </Panel>
  );
}
