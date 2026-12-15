import { useMediaUrl } from "@ampm/api-client";
import type {
  HotelDetailView,
  HotelRoomClientView,
  HotelVenueClientView,
  MediaVideoItem,
  WeddingReferenceClientItem,
} from "@ampm/core";
import { Icon, ListItem, Row, Stack, Text, Video } from "@ampm/ui";

import { venueDetailLines, roomKindLine } from "./hotel-detail.format";
import { HotelFacilities } from "./hotel-facilities";
import { HotelFood } from "./hotel-food";
import { HotelGallery } from "./hotel-gallery";
import { HotelLocation } from "./hotel-location";
import { HotelRates } from "./hotel-rates";
import {
  facilitiesLine,
  roomMetaLine,
  venueCapacities,
  venueKindLine,
  type HotelSection,
} from "./hotels.format";

export interface HotelSectionBodyProps {
  readonly hotel: HotelDetailView;
  readonly section: HotelSection;
}

/** The content under the hotel page's tab strip, one section at a time. */
export function HotelSectionBody({ hotel, section }: HotelSectionBodyProps) {
  if (section === "overview") return <HotelOverview hotel={hotel} />;
  if (section === "venues") return <HotelVenues venues={hotel.venues} />;
  if (section === "rooms") return <HotelRooms rooms={hotel.rooms} />;
  if (section === "gallery") return <HotelGallery hotel={hotel} />;
  if (section === "video") return <HotelVideos videos={hotel.videos} />;
  if (section === "weddings") return <HotelWeddings references={hotel.references} />;
  return <HotelRates rates={hotel.rates} />;
}

function HotelOverview({ hotel }: { readonly hotel: HotelDetailView }) {
  return (
    <Stack gap={3}>
      {hotel.description ? <Text>{hotel.description}</Text> : null}
      {hotel.parentGroup ? (
        <Text variant="bodySmall" tone="muted">
          {`Part of ${hotel.parentGroup}`}
        </Text>
      ) : null}
      <HotelFacilities hotel={hotel} />
      <HotelFood hotel={hotel} />
      <HotelLocation hotel={hotel} />
    </Stack>
  );
}

/**
 * The function/event spaces a client weighs (CP-05 "Venues"): kind and setting, capacities and area in
 * the unit the hotel published, dimensions, other layouts and notes (Slice 12), amenities.
 */
function HotelVenues({ venues }: { readonly venues: readonly HotelVenueClientView[] }) {
  return (
    <Stack gap={4}>
      {venues.map((venue) => (
        <VenueRow key={venue.id} venue={venue} />
      ))}
    </Stack>
  );
}

function VenueRow({ venue }: { readonly venue: HotelVenueClientView }) {
  const capacities = venueCapacities(venue);
  const facilities = facilitiesLine(venue.facilities);
  return (
    <Stack gap={1}>
      <Text variant="label" tone="primary">
        {venue.name}
      </Text>
      <Text variant="bodySmall" tone="muted">
        {venueKindLine(venue)}
      </Text>
      {capacities ? (
        <Row gap={2} align="start">
          <Icon name="users" size="sm" tone="muted" />
          <Text variant="bodySmall" className="flex-1">
            {capacities}
          </Text>
        </Row>
      ) : null}
      {venue.description ? (
        <Text variant="bodySmall" tone="muted">
          {venue.description}
        </Text>
      ) : null}
      {venueDetailLines(venue).map((line) => (
        <Text key={line} variant="caption" tone="muted">
          {line}
        </Text>
      ))}
      {facilities ? (
        <Text variant="caption" tone="muted">
          {facilities}
        </Text>
      ) : null}
    </Stack>
  );
}

/** The room categories a client weighs (CP-05 "Rooms"): kind, view, beds, count, occupancy, size, amenities. */
function HotelRooms({ rooms }: { readonly rooms: readonly HotelRoomClientView[] }) {
  return (
    <Stack gap={4}>
      {rooms.map((room) => (
        <RoomRow key={room.id} room={room} />
      ))}
    </Stack>
  );
}

function RoomRow({ room }: { readonly room: HotelRoomClientView }) {
  const meta = roomMetaLine(room);
  const kind = roomKindLine(room);
  const facilities = facilitiesLine(room.facilities);
  return (
    <Stack gap={1}>
      <Text variant="label" tone="primary">
        {room.name}
      </Text>
      {kind ? (
        <Text variant="bodySmall" tone="muted">
          {kind}
        </Text>
      ) : null}
      {meta ? (
        <Row gap={2} align="start">
          <Icon name="bed" size="sm" tone="muted" />
          <Text variant="bodySmall" className="flex-1">
            {meta}
          </Text>
        </Row>
      ) : null}
      {room.description ? (
        <Text variant="bodySmall" tone="muted">
          {room.description}
        </Text>
      ) : null}
      {facilities ? (
        <Text variant="caption" tone="muted">
          {facilities}
        </Text>
      ) : null}
    </Stack>
  );
}

/** The client-visible videos (feature 9.3c): each plays inline with the platform's own controls. */
function HotelVideos({ videos }: { readonly videos: readonly MediaVideoItem[] }) {
  return (
    <Stack gap={3}>
      {videos.map((video) => (
        <HotelVideo key={video.id} video={video} />
      ))}
    </Stack>
  );
}

/**
 * One video: its signed URL resolved against the API base (the MediaImage rule), then the shared player, with
 * the caption shown as visible text beneath it. The visible caption is what conveys it on the web export —
 * there expo-video's `<video>` drops the accessibility label — so sighted and screen-reader clients both read
 * it; the player keeps the label as its own name on native (and a generic one when there is no caption).
 */
function HotelVideo({ video }: { readonly video: MediaVideoItem }) {
  const resolveMediaUrl = useMediaUrl();
  const source = resolveMediaUrl(video.url);
  if (!source) return null;
  return (
    <Stack gap={1}>
      <Video
        source={source}
        label={video.caption ?? "Hotel video"}
        className="aspect-video w-full"
        radius="lg"
      />
      {video.caption ? (
        <Text variant="bodySmall" tone="muted">
          {video.caption}
        </Text>
      ) : null}
    </Stack>
  );
}

/** Previous weddings at the hotel (D6 "Weddings here"), shown only with the family's consent (GP-20). */
function HotelWeddings({
  references,
}: {
  readonly references: readonly WeddingReferenceClientItem[];
}) {
  return (
    <Stack gap={2}>
      <Text variant="eyebrow">Shown with the family’s permission</Text>
      {references.map((reference) => (
        <ListItem
          key={reference.id}
          title={`Wedding in ${reference.eventYear}`}
          subtitle={reference.descriptionClient ?? undefined}
          meta={reference.guestCount === null ? undefined : `${reference.guestCount} guests`}
        />
      ))}
    </Stack>
  );
}
