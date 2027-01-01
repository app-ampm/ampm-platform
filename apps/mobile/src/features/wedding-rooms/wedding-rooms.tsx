import { useState, type ReactNode } from "react";

import { useMe, useRoomBlocks, useRoomRates } from "@ampm/api-client";
import type { Money, RoomBlock, WeddingProjectStaffView, WeddingRoomBlocks } from "@ampm/core";
import { Button, EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { useGuestPermissions } from "@/features/guests/use-guest-permissions";
import { roomingHref } from "@/features/rooming/rooming.format";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDays, weddingHotelsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { GiveBackSheet } from "./give-back-sheet";
import { HotelRooms, type HotelRoomsProps } from "./hotel-rooms";
import { OurRateSheet, type OurRateTarget } from "./our-rate-sheet";
import { RoomBlockSheet } from "./room-block-sheet";
import { kindsOf } from "./room-block-form";
import { heldStanding } from "./rooms.format";
import { useRoomPermissions } from "./use-room-permissions";

const HOLD = "Hold rooms";
const TITLE = "Rooms held";

export interface WeddingRoomsProps {
  readonly wedding: WeddingProjectStaffView;
}

interface HeadProps extends WeddingRoomsProps {
  /** How many there are in all, after the wedding's days. */
  readonly standing?: string | undefined;
  readonly actions?: ReactNode;
}

function Head({ wedding, standing, actions }: HeadProps) {
  const line = standing && `${weddingDays(wedding)}. ${standing}`;
  return <WeddingHead {...{ wedding, line, actions }} section="rooms" title={TITLE} />;
}

const RoomsLoading = () => (
  <Stack gap={4.5} testID="rooms-loading">
    <Skeleton className="h-10 w-2/5 rounded-md" />
    <Skeleton className="h-56 w-full rounded-md" />
  </Stack>
);

interface NoRoomsProps extends WeddingRoomsProps {
  readonly hotels: WeddingRoomBlocks["hotels"];
  readonly onHold: (() => void) | undefined;
}

/** Before any rooms are held: a hotel first, then the kinds of room it has, then the rooms. */
function NoRooms({ wedding, hotels, onHold }: NoRoomsProps) {
  const link = usePageLink();
  const empty = { icon: "bed", title: "No rooms held yet", testID: "rooms-none" } as const;
  if (hotels.length === 0) {
    const { href, onPress } = link(weddingHotelsHref(wedding.id));
    return (
      <EmptyState
        {...empty}
        description="Put a hotel on the wedding first. Its rooms are held here."
        action={{ label: "Open hotels", variant: "secondary", href, onPress }}
      />
    );
  }
  if (!hotels.some(({ kinds }) => kinds.length > 0)) {
    return (
      <EmptyState
        {...empty}
        description="We don’t know which kinds of room these hotels have. The Hotel team adds them on the hotel’s own page."
      />
    );
  }
  return (
    <EmptyState
      {...empty}
      description={
        onHold
          ? "Write down how many of which kind a hotel keeps for the guests, and by when you give back the rest."
          : "They show here once the Hotel team holds some."
      }
      action={onHold ? { label: HOLD, variant: "primary", onPress: onHold } : undefined}
    />
  );
}

/** Which sheet is open, and on what. */
type Open =
  | { readonly sheet: "rooms"; readonly target: RoomBlock | "new" }
  | { readonly sheet: "give-back"; readonly target: RoomBlock }
  | { readonly sheet: "our-rate"; readonly target: OurRateTarget };

interface SheetsProps extends WeddingRoomsProps {
  readonly hotels: WeddingRoomBlocks["hotels"];
  readonly open: Open | null;
  readonly onClose: () => void;
}

function Sheets({ wedding, hotels, open, onClose }: SheetsProps) {
  const { canHold, canSetRates } = useRoomPermissions(wedding);
  const projectId = wedding.id;
  return (
    <>
      {canHold ? (
        <>
          <RoomBlockSheet
            wedding={wedding}
            hotels={hotels}
            target={open?.sheet === "rooms" ? open.target : null}
            onClose={onClose}
          />
          <GiveBackSheet
            projectId={projectId}
            target={open?.sheet === "give-back" ? open.target : null}
            onClose={onClose}
          />
        </>
      ) : null}
      {canSetRates ? (
        <OurRateSheet
          projectId={projectId}
          target={open?.sheet === "our-rate" ? open.target : null}
          onClose={onClose}
        />
      ) : null}
    </>
  );
}

/** What AMPM pays for each, by the rooms' id; null for whoever may not read it, and until it is here. */
function useOurRates(wedding: WeddingProjectStaffView): ReadonlyMap<string, Money> | null {
  const { canReadRates } = useRoomPermissions(wedding);
  const { data } = useRoomRates(wedding.id, { enabled: canReadRates });
  return data ? new Map(data.items.map(({ blockId, ourRate }) => [blockId, ourRate])) : null;
}

/** What the reader may do about rooms, each opening its sheet. */
function useRowActions(wedding: WeddingProjectStaffView, open: (sheet: Open) => void) {
  const { canHold, canSetRates } = useRoomPermissions(wedding);
  const rates = useOurRates(wedding);
  const actionsOn: HotelRoomsProps["actionsOn"] = (block) => {
    const rate = rates?.get(block.id) ?? null;
    return {
      onChange: canHold ? () => open({ sheet: "rooms", target: block }) : undefined,
      onGiveBack: canHold ? () => open({ sheet: "give-back", target: block }) : undefined,
      // Not before it is known what stands there.
      onSetOurRate:
        canSetRates && rates
          ? () => open({ sheet: "our-rate", target: { block, rate } })
          : undefined,
    };
  };
  return { rates, actionsOn };
}

/** The way to the rooming board, for whoever may read who sleeps where. */
function BoardLink({ projectId }: { readonly projectId: string }) {
  const { rooms } = useGuestPermissions();
  const link = usePageLink();
  if (!rooms.canRead) return null;
  return (
    <Button variant="secondary" {...link(roomingHref(projectId))} testID="rooms-board">
      Who sleeps where
    </Button>
  );
}

interface HeadActionsProps extends WeddingRoomsProps {
  readonly onHold: (() => void) | undefined;
}

/** Who sleeps where, and in gold more rooms, for whoever may. */
function HeadActions({ wedding, onHold }: HeadActionsProps) {
  return (
    <>
      <BoardLink projectId={wedding.id} />
      {onHold ? (
        <Button onPress={onHold} testID="rooms-add">
          {HOLD}
        </Button>
      ) : null}
    </>
  );
}

interface HeldProps extends WeddingRoomsProps {
  readonly held: WeddingRoomBlocks;
}

function Held({ wedding, held }: HeldProps) {
  const { hotels, blocks } = held;
  const { canHold } = useRoomPermissions(wedding);
  const [open, setOpen] = useState<Open | null>(null);
  const row = useRowActions(wedding, setOpen);
  const canAdd = canHold && kindsOf(held).length > 0;
  const onHold = canAdd ? () => setOpen({ sheet: "rooms", target: "new" }) : undefined;
  const isEmpty = blocks.length === 0;
  return (
    <>
      <Head
        wedding={wedding}
        standing={heldStanding(blocks)}
        actions={isEmpty ? undefined : <HeadActions {...{ wedding, onHold }} />}
      />
      {isEmpty ? (
        <NoRooms wedding={wedding} hotels={hotels} onHold={onHold} />
      ) : (
        <Stack gap={12} testID="wedding-rooms">
          <HotelRooms hotels={hotels} blocks={blocks} now={new Date()} {...row} />
        </Stack>
      )}
      <Sheets wedding={wedding} hotels={hotels} open={open} onClose={() => setOpen(null)} />
    </>
  );
}

function OpenRooms({ wedding }: WeddingRoomsProps) {
  const { data, isError, error, refetch } = useRoomBlocks(wedding.id);
  if (data) return <Held wedding={wedding} held={data} />;
  return (
    <>
      <Head wedding={wedding} />
      {isError ? (
        <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />
      ) : (
        <RoomsLoading />
      )}
    </>
  );
}

/**
 * TW-55, the rooms a wedding's hotels hold for its guests (Q19, D-382), hotel by hotel: how many of which kind, for which
 * nights, how far each hotel has gone, and by when the rest go back.
 *
 *   <WeddingRooms wedding={wedding} />
 */
export function WeddingRooms({ wedding }: WeddingRoomsProps) {
  const { canOpen } = useRoomPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (canOpen) return <OpenRooms wedding={wedding} />;
  return (
    <>
      <Head wedding={wedding} />
      {isKnown ? (
        <EmptyState icon="lock" title="Rooms aren’t part of your role" />
      ) : (
        <RoomsLoading />
      )}
    </>
  );
}
