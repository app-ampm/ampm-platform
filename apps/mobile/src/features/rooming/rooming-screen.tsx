import { useState, type ReactNode } from "react";

import { useHomesWithoutRoom, useRooming } from "@ampm/api-client";
import type { WeddingProjectSummary } from "@ampm/core";
import { Button, Columns, Row, Screen, Skeleton } from "@ampm/ui";

import { GuestPartGate } from "@/features/guests/guest-part-gate";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";

import { RoomingBoard } from "./rooming-board";
import { RoomingSheets, type RoomingSheet } from "./rooming-sheets";
import { boardStanding } from "./rooming.format";
import { useRoomingPermissions } from "./use-rooming-permissions";

function RoomingLoading() {
  return (
    <Columns ratios={[1, 2]} gap={4.5} align="start" testID="rooming-loading">
      <Skeleton key="waiting" className="h-80 w-full rounded-3xl" />
      <Skeleton key="rooms" className="h-80 w-full rounded-3xl" />
    </Columns>
  );
}

const NOT_THEIRS = {
  icon: "lock",
  title: "The rooms aren’t part of your role",
  description: "The RSVP team and Hospitality give them out.",
} as const;

/** The board of the wedding that is shown, what waits beside it, and which sheet is open over them. */
function useRoomingPage(projectId: string | null | undefined, wedding?: WeddingProjectSummary) {
  const rights = useRoomingPermissions(wedding);
  const id = projectId ?? "";
  const rooming = useRooming(id, { enabled: id !== "" && rights.canOpen });
  const waiting = useHomesWithoutRoom(
    id,
    { show: "waiting" },
    {
      enabled: id !== "" && rights.canReadWaiting,
    },
  );
  const [open, setOpen] = useState<RoomingSheet | null>(null);
  return { id, rights, rooming, counts: waiting.first?.counts, open, setOpen };
}

type RoomingPage = ReturnType<typeof useRoomingPage>;

/** More rooms, and the hotel's list, for whoever may; while there is none, the page itself asks for the first rooms. */
function HeaderActions({ rooming, rights, setOpen }: RoomingPage) {
  if (!rooming.data?.rooms.length) return null;
  return (
    <Row gap={2} wrap>
      {rights.canReadLists ? (
        <Button
          variant="secondary"
          size="sm"
          onPress={() => setOpen({ sheet: "lists" })}
          testID="rooming-lists"
        >
          List for the hotel
        </Button>
      ) : null}
      {rights.canAdd ? (
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          onPress={() => setOpen({ sheet: "form", target: "new" })}
          testID="rooming-add"
        >
          Add rooms
        </Button>
      ) : null}
    </Row>
  );
}

export interface RoomingScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-55, who sleeps where (Admin-Rooms, D-383): the hotel's rooms by wing and floor with who is in each, and the homes
 * that still need one. AMPM's team puts every guest in a room itself (Q19).
 *
 *   <RoomingScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function RoomingScreen({ weddingId, tabBar }: RoomingScreenProps) {
  const { canOpen } = useRoomingPermissions(undefined);
  const weddings = useGuestWeddings({ enabled: canOpen });
  const { projectId, choose, unread } = useShownWedding(weddings, weddingId);
  const wedding = weddings.items.find(({ id }) => id === projectId);
  const page = useRoomingPage(projectId, wedding);
  const { id, rooming, counts, rights, open, setOpen } = page;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Rooms"
          {...{ weddings, projectId }}
          standing={rooming.data && boardStanding(rooming.data, counts)}
          onWedding={choose}
          actions={<HeaderActions {...page} />}
        />
      }
    >
      <GuestPartGate
        query={rooming}
        {...{ projectId, canOpen, unread }}
        notTheirs={NOT_THEIRS}
        shows="The rooms show here"
        signIn="Sign in to view the rooms"
        loading={<RoomingLoading />}
        testID="rooming"
      >
        {(board) => (
          <>
            <RoomingBoard {...{ board, counts, rights }} key={id} projectId={id} onOpen={setOpen} />
            <RoomingSheets {...{ wedding, board, rights, open }} projectId={id} onOpen={setOpen} />
          </>
        )}
      </GuestPartGate>
    </Screen>
  );
}
