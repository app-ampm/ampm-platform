import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import {
  useAddHotelMedia,
  useDeleteMedia,
  useHotelMedia,
  useStaffHotel,
  useUpdateMedia,
} from "@ampm/api-client";
import type { MediaAssetPage, MediaAssetView } from "@ampm/core";
import { Button, Columns, EmptyState, QueryErrorState, Screen } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { AddMediaSheet } from "./add-media-sheet";
import { DeleteMediaConfirm } from "./delete-media-confirm";
import { HotelPhotosCard } from "./hotel-photos-card";
import { HotelRecordHeader } from "./hotel-record-header";
import { MediaEditSheet } from "./media-edit-sheet";
import { MediaList } from "./media-list";
import { MediaLoading } from "./media-loading";
import { VISIBILITY_OPTIONS } from "./media.format";
import { useMediaManager } from "./use-media-manager";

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

interface AddHotelMediaProps {
  readonly hotelId: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The add sheet with an upload of its own, so one still on its way never holds up the next. */
function AddHotelMedia({ hotelId, open, onClose }: AddHotelMediaProps) {
  const add = useAddHotelMedia(hotelId);
  return (
    <AddMediaSheet add={add} visibilities={VISIBILITY_OPTIONS} open={open} onClose={onClose} />
  );
}

export interface HotelMediaScreenProps {
  readonly hotelId: string;
  readonly tabBar?: ReactNode;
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
  const update = useUpdateMedia(hotelId);
  const manager = useMediaManager<MediaAssetView>(useDeleteMedia(hotelId));
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <HotelRecordHeader
          hotelId={hotelId}
          section="media"
          hotel={hotel.data}
          // The page's gold action: a file, who sees it and whether AMPM may use it, before anything is saved (#127).
          actions={
            <Button
              variant="primary"
              size="sm"
              icon="plus"
              onPress={manager.startAdd}
              testID="media-add"
            >
              Add a photo or video
            </Button>
          }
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
      <AddHotelMedia
        key={manager.addSession}
        hotelId={hotelId}
        open={manager.isAdding}
        onClose={manager.closeAdd}
      />
      <MediaEditSheet
        media={manager.editing}
        update={update}
        visibilities={VISIBILITY_OPTIONS}
        onClose={manager.closeEdit}
      />
      <DeleteMediaConfirm
        manager={manager}
        description="It leaves the hotel, and clients no longer see it."
      />
    </Screen>
  );
}
