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
import { Button, EmptyState, QueryErrorState, Screen, Section } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";

import { AddMediaSheet } from "./add-media-sheet";
import { DeleteMediaConfirm } from "./delete-media-confirm";
import { HotelStillThere } from "./hotel-gone";
import { HotelPhotosCard } from "./hotel-photos-card";
import { HotelRecordHeader } from "./hotel-record-header";
import { MediaEditSheet } from "./media-edit-sheet";
import { MediaList } from "./media-list";
import { MediaLoading } from "./media-loading";
import { mediaHeading, VISIBILITY_OPTIONS } from "./media.format";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";
import { useMediaManager } from "./use-media-manager";

interface BodyProps {
  readonly media: UseQueryResult<MediaAssetPage>;
  readonly onEdit: ((media: MediaAssetView) => void) | undefined;
  readonly onDelete: ((media: MediaAssetView) => void) | undefined;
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
        description={
          onEdit
            ? "Add photos and videos of this hotel. Until then, clients see its name on a plain panel."
            : "Clients see its name on a plain panel until the hotel team adds some."
        }
      />
    );
  }
  return (
    <Section title={mediaHeading(media.data.items)}>
      <MediaList items={media.data.items} onEdit={onEdit} onDelete={onDelete} />
    </Section>
  );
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
 * yes and the website switch. The Hotel team and the Super Admin change them; another reader only looks. Gated
 * server-side.
 *
 *   <HotelMediaScreen hotelId={id} tabBar={<AppTabBar />} />
 */
export function HotelMediaScreen({ hotelId, tabBar }: HotelMediaScreenProps) {
  const hotel = useStaffHotel(hotelId);
  const media = useHotelMedia(hotelId);
  const update = useUpdateMedia(hotelId);
  const can = useHotelRecordPermissions().photos;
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
            can.canCreate ? (
              <Button onPress={manager.startAdd} testID="media-add">
                Add a photo or video
              </Button>
            ) : undefined
          }
        />
      }
    >
      <HotelStillThere hotel={hotel}>
        <PageColumns
          look="close"
          ratio={1.9}
          main={
            <MediaBody
              media={media}
              onEdit={can.canUpdate ? manager.startEdit : undefined}
              onDelete={can.canDelete ? manager.startDelete : undefined}
            />
          }
          side={media.isError ? null : <HotelPhotosCard hotelId={hotelId} hotel={hotel.data} />}
          testID="media-split"
        />
      </HotelStillThere>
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
