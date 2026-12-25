import { useState, type ReactNode } from "react";

import { useHomesWithoutRoom, useMe, useRooming } from "@ampm/api-client";
import type { WeddingProjectSummary } from "@ampm/core";
import {
  Button,
  Columns,
  EmptyState,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { GuestWeddingPick } from "@/features/guests/guest-wedding-pick";
import { GUESTS_OFF } from "@/features/guests/guests.format";
import { useGuestWeddings, type GuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { RoomingBoard } from "./rooming-board";
import { RoomingSheets, type RoomingSheet } from "./rooming-sheets";
import { boardStanding } from "./rooming.format";
import { useRoomingPermissions } from "./use-rooming-permissions";

interface HeaderProps {
  readonly weddings: GuestWeddings;
  readonly projectId: string | undefined;
  /** Where the board stands; undefined until it is read. */
  readonly standing: string | undefined;
  readonly onWedding: (projectId: string | null) => void;
  /** Left out for whoever may not, and where the page itself asks for the first rooms. */
  readonly onAdd: (() => void) | undefined;
  /** Left out for whoever may not read what the hotel was given, and while there is no room. */
  readonly onLists: (() => void) | undefined;
}

function HeaderActions({ onAdd, onLists }: Pick<HeaderProps, "onAdd" | "onLists">) {
  return (
    <Row gap={2} wrap>
      {onLists ? (
        <Button variant="secondary" size="sm" onPress={onLists} testID="rooming-lists">
          List for the hotel
        </Button>
      ) : null}
      {onAdd ? (
        <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} testID="rooming-add">
          Add rooms
        </Button>
      ) : null}
    </Row>
  );
}

function RoomingHeader(props: HeaderProps) {
  const { weddings, projectId, standing, onWedding, onAdd, onLists } = props;
  const { isWide } = useWindowClass();
  const name = weddings.items.length === 1 ? weddings.items[0]?.name : undefined;
  return (
    <Stack gap={4.5}>
      <ScreenHeader
        title="Rooms"
        subtitle={[name, standing].filter(Boolean).join(". ") || undefined}
        actions={onAdd || onLists ? <HeaderActions {...{ onAdd, onLists }} /> : undefined}
      />
      <GuestWeddingPick
        weddings={weddings}
        value={projectId ?? null}
        onChange={onWedding}
        isOneOnly
        className={isWide ? "w-72" : "w-full"}
      />
    </Stack>
  );
}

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

/** Why there is no board to show, for whoever may not read it or is on no wedding; null when there is one. */
function useNoBoard(projectId: string | null | undefined): ReactNode {
  const { isOff, canOpen } = useRoomingPermissions(undefined);
  const isMeKnown = useMe().data !== undefined;
  if (isMeKnown && !canOpen) {
    return <EmptyState {...(isOff ? GUESTS_OFF : NOT_THEIRS)} testID="rooming-off" />;
  }
  if (projectId !== null) return null;
  return (
    <EmptyState
      icon="heart"
      title="No wedding yet"
      description="The rooms show here once you are on a wedding’s team."
      testID="rooming-no-wedding"
    />
  );
}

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

interface BodyProps {
  readonly page: RoomingPage;
  readonly wedding: WeddingProjectSummary | undefined;
}

/** The board and its sheets, or how far reading it has come. */
function RoomingBody({ page, wedding }: BodyProps) {
  const { id, rights, rooming, counts, open, setOpen } = page;
  const goToSignIn = useGoToSignIn();
  const board = rooming.data;
  if (board) {
    return (
      <>
        <RoomingBoard {...{ board, counts, rights }} key={id} projectId={id} onOpen={setOpen} />
        <RoomingSheets {...{ wedding, board, rights, open }} projectId={id} onOpen={setOpen} />
      </>
    );
  }
  if (!rooming.isError) return <RoomingLoading />;
  return (
    <QueryErrorState
      error={rooming.error}
      onRetry={() => void rooming.refetch()}
      onSignIn={goToSignIn}
      signIn={{ title: "Sign in to view the rooms" }}
    />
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
  const { projectId, choose } = useShownWedding(weddings, weddingId);
  const wedding = weddings.items.find(({ id }) => id === projectId);
  const page = useRoomingPage(projectId, wedding);
  const none = useNoBoard(projectId);
  const board = page.rooming.data;
  const hasRooms = board !== undefined && board.rooms.length > 0;
  const { rights, setOpen } = page;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <RoomingHeader
          weddings={weddings}
          projectId={projectId ?? undefined}
          standing={board && boardStanding(board, page.counts)}
          onWedding={choose}
          onAdd={
            hasRooms && rights.canAdd ? () => setOpen({ sheet: "form", target: "new" }) : undefined
          }
          onLists={hasRooms && rights.canReadLists ? () => setOpen({ sheet: "lists" }) : undefined}
        />
      }
    >
      {none ?? <RoomingBody page={page} wedding={wedding} />}
    </Screen>
  );
}
