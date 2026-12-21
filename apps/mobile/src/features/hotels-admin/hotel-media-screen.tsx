import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { View } from "react-native";

import { useDeleteMedia, useHotelMedia, useStaffHotel } from "@ampm/api-client";
import { type MediaAssetPage, type MediaAssetView } from "@ampm/core";
import {
  Button,
  Card,
  Columns,
  ConfirmSheet,
  EmptyState,
  Grid,
  QueryErrorState,
  Screen,
  Skeleton,
  useLayoutAt,
  useToast,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { AddMediaSheet } from "./add-media-sheet";
import { HotelPhotosCard } from "./hotel-photos-card";
import { HotelRecordHeader } from "./hotel-record-header";
import { MediaEditSheet } from "./media-edit-sheet";
import { MediaRow } from "./media-row";
import { MediaTile } from "./media-tile";

/** The edit / delete orchestration for the media manager, kept out of the view. */
function useMediaManager(hotelId: string) {
  const toast = useToast();
  const remove = useDeleteMedia(hotelId);
  const [editing, setEditing] = useState<MediaAssetView | null>(null);
  const [deleting, setDeleting] = useState<MediaAssetView | null>(null);
  const confirmDelete = (): void => {
    if (!deleting || remove.isPending) return;
    const noun = deleting.kind === "video" ? "video" : "photo";
    const name = deleting.caption ?? (deleting.kind === "video" ? "The video" : "The photo");
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.show({ title: `${name} was removed`, tone: "success" });
        setDeleting(null);
      },
      onError: () => toast.show({ title: `Could not remove the ${noun}`, tone: "danger" }),
    });
  };
  return {
    editing,
    startEdit: (media: MediaAssetView): void => setEditing(media),
    closeEdit: (): void => setEditing(null),
    deleting,
    startDelete: (media: MediaAssetView): void => setDeleting(media),
    cancelDelete: (): void => setDeleting(null),
    confirmDelete,
    deletePending: remove.isPending,
  };
}

function MediaLoading() {
  return (
    <Grid columns={{ base: 1, md: 3 }} gap={4} testID="media-loading">
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
    </Grid>
  );
}

interface BodyProps {
  readonly media: UseQueryResult<MediaAssetPage>;
  readonly onEdit: (media: MediaAssetView) => void;
  readonly onDelete: (media: MediaAssetView) => void;
}

function MediaBody({ media, onEdit, onDelete }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (media.isPending) return <MediaLoading />;
  if (media.isError) {
    return (
      <QueryErrorState
        error={media.error}
        onRetry={() => void media.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to open the photos",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (media.data.items.length === 0) {
    return (
      <EmptyState
        title="No photos yet"
        description="Add photos and videos of this hotel. Until then, clients see a drawing of the place."
      />
    );
  }
  return <MediaList items={media.data.items} onEdit={onEdit} onDelete={onDelete} />;
}

/**
 * The hotel's photos and videos: one card of rows on a phone, picture cards three across from 768. Rows and
 * cards hold no state of their own (the editor and the confirm live on the screen), so swapping them when
 * the window crosses 768 loses nothing.
 */
function MediaList({
  items,
  onEdit,
  onDelete,
}: Omit<BodyProps, "media"> & { readonly items: readonly MediaAssetView[] }) {
  const isWide = useLayoutAt("md");
  if (!isWide) {
    return (
      <Card tone="paper" padding="none" className="px-4.5 py-1.5" testID="media-list">
        {items.map((item, index) => (
          <MediaRow
            key={item.id}
            media={item}
            onEdit={onEdit}
            onDelete={onDelete}
            isFirst={index === 0}
          />
        ))}
      </Card>
    );
  }
  return (
    <View testID="media-list">
      <Grid columns={{ md: 3 }} gap={4} testID="media-grid">
        {items.map((item) => (
          <MediaTile key={item.id} media={item} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </Grid>
    </View>
  );
}

type MediaManager = ReturnType<typeof useMediaManager>;

/**
 * The page's gold action: choose a file and say who sees it and whether AMPM may use it, before anything is
 * saved (#127).
 */
function AddMediaButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <Button variant="primary" size="sm" icon="plus" onPress={onPress} testID="media-add">
      Add a photo or video
    </Button>
  );
}

/** The confirm shown before a photo or video is removed from the hotel. */
function DeleteMediaConfirm({ manager }: { readonly manager: MediaManager }) {
  const noun = manager.deleting?.kind === "video" ? "video" : "photo";
  return (
    <ConfirmSheet
      open={manager.deleting !== null}
      onClose={manager.cancelDelete}
      title={
        manager.deleting ? `Remove ${manager.deleting.caption ?? `this ${noun}`}?` : "Remove it?"
      }
      description="It leaves the hotel, and clients no longer see it."
      confirmLabel={`Remove ${noun}`}
      destructive
      loading={manager.deletePending}
      onConfirm={manager.confirmDelete}
      testID="media-remove"
    />
  );
}

export interface HotelMediaScreenProps {
  readonly hotelId: string;
  readonly tabBar?: ReactNode;
}

/**
 * The add-media sheet with a per-open session key, so each open mounts a fresh sheet — a slow upload still in
 * flight from a previous open can never reset or close the reopened one. Returns the opener + the element.
 */
function useAddSheet(hotelId: string) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const openSheet = (): void => {
    setSession((value) => value + 1);
    setOpen(true);
  };
  const sheet = (
    <AddMediaSheet key={session} hotelId={hotelId} open={open} onClose={() => setOpen(false)} />
  );
  return { openSheet, sheet };
}

/**
 * A hotel's Photos tab (H1.1): add photos and videos (registered, uploaded, then scanned, and refused when
 * the scan fails), caption them and say who sees them and whether AMPM may use them. One that is scanned,
 * cleared and shown to clients appears on the client's hotel page by itself. Beside them, what still needs a
 * yes and the website switch. Hotel team and Super Admin only, gated server-side.
 *
 *   <HotelMediaScreen hotelId={id} tabBar={<AppTabBar />} />
 */
export function HotelMediaScreen({ hotelId, tabBar }: HotelMediaScreenProps) {
  const hotel = useStaffHotel(hotelId);
  const media = useHotelMedia(hotelId);
  const manager = useMediaManager(hotelId);
  const addSheet = useAddSheet(hotelId);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <HotelRecordHeader
          hotelId={hotelId}
          section="media"
          hotel={hotel.data}
          actions={<AddMediaButton onPress={addSheet.openSheet} />}
        />
      }
    >
      <Columns ratios={[2.4, 1]} gap={4.5} align="start" testID="media-split">
        <MediaBody
          key="main"
          media={media}
          onEdit={manager.startEdit}
          onDelete={manager.startDelete}
        />
        {media.isError ? null : <HotelPhotosCard key="side" hotelId={hotelId} hotel={hotel.data} />}
      </Columns>
      {/* At screen level, outside the rows-or-tiles switch, so an open modal survives a resize. */}
      {addSheet.sheet}
      <MediaEditSheet hotelId={hotelId} media={manager.editing} onClose={manager.closeEdit} />
      <DeleteMediaConfirm manager={manager} />
    </Screen>
  );
}
