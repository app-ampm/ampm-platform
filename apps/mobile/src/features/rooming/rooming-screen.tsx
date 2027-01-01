import { useState, type ReactNode } from "react";

import { useHomesWithoutRoom, useRooming } from "@ampm/api-client";
import type { WeddingProjectSummary, WeddingRooming } from "@ampm/core";
import { Button, Grid, Screen, Skeleton } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { GuestPartGate } from "@/features/guests/guest-part-gate";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";

import { RoomingBoard } from "./rooming-board";
import { RoomingSheets, type RoomingSheet } from "./rooming-sheets";
import { boardStanding } from "./rooming.format";
import { useRoomingPermissions } from "./use-rooming-permissions";

/** As many tiles as a wing's first floors have, at the places they will take. */
const TILES = Array.from({ length: 10 }, (_unused, at) => `room-${at}`);

function RoomingLoading() {
  return (
    <PageColumns
      look="close"
      ratio={2.1}
      testID="rooming-loading"
      main={
        <Grid columns={{ base: 2, md: 4, lg: 4, xl: 5 }} gap={2} narrowest={104}>
          {TILES.map((tile) => (
            <Skeleton key={tile} className="h-20 w-full rounded" />
          ))}
        </Grid>
      }
      side={<Skeleton className="h-80 w-full rounded-md" />}
    />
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

/** More rooms, and in gold the hotel's list, for whoever may; while there is none, the page itself asks for the first rooms. */
function HeaderActions({ rooming, rights, setOpen }: RoomingPage) {
  if (!rooming.data?.rooms.length) return null;
  return (
    <>
      {rights.canAdd ? (
        <Button
          variant="secondary"
          onPress={() => setOpen({ sheet: "form", target: "new" })}
          testID="rooming-add"
        >
          Add rooms
        </Button>
      ) : null}
      {rights.canReadLists ? (
        <Button onPress={() => setOpen({ sheet: "lists" })} testID="rooming-lists">
          List for the hotel
        </Button>
      ) : null}
    </>
  );
}

interface RoomingProps extends RoomingPage {
  readonly board: WeddingRooming;
  readonly wedding: WeddingProjectSummary | undefined;
}

/** The board, and what is opened over it. */
function Rooming({ id, board, wedding, counts, rights, open, setOpen }: RoomingProps) {
  const shared = { projectId: id, wedding, board, rights, onOpen: setOpen };
  return (
    <>
      <RoomingBoard key={id} {...shared} counts={counts} />
      <RoomingSheets {...shared} open={open} />
    </>
  );
}

export interface RoomingScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-55, who sleeps where (ARooming, D-383): the hotel's rooms by wing and kind with who is in each, and the homes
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
  const { rooming, counts } = page;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Who sleeps where"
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
        {(board) => <Rooming {...page} {...{ board, wedding }} />}
      </GuestPartGate>
    </Screen>
  );
}
