import { useState } from "react";

import { useMe, useWeddingPlaces } from "@ampm/api-client";
import type { ExternalVenue, WeddingHotel, WeddingProjectStaffView } from "@ampm/core";
import { Columns, EmptyState, Skeleton, StatusChip, Text } from "@ampm/ui";

import { AddHotelSheet } from "./add-hotel-sheet";
import { HotelPlaceSheet } from "./hotel-place-sheet";
import { ListPanel } from "./list-panel";
import { PlaceRow, type PlaceContact } from "./place-row";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import { VenueSheet } from "./venue-sheet";
import { hotelRoleLabel, venueLine } from "./wedding-places.format";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

const NO_HOTELS: readonly WeddingHotel[] = [];
const NO_VENUES: readonly ExternalVenue[] = [];

const hotelContacts = ({ contacts = [] }: WeddingHotel): readonly PlaceContact[] =>
  contacts.map(({ id, name, roleTitle, phone, email }) => ({
    id,
    name,
    role: roleTitle,
    phone,
    email,
  }));

/** The one person or number of a venue; one with a number alone is called by the venue's name. */
function venueContacts({ id, name, contact }: ExternalVenue): readonly PlaceContact[] {
  if (!contact) return [];
  return [{ id, name: contact.name ?? name, role: null, phone: contact.phone, email: null }];
}

interface HotelRowsProps {
  readonly hotels: readonly WeddingHotel[];
  /** Opens one to change; left out for a reader who may not. */
  readonly onChange: ((place: WeddingHotel) => void) | undefined;
}

function HotelRows({ hotels, onChange }: HotelRowsProps) {
  if (hotels.length === 0) return <Text tone="muted">No hotel chosen yet.</Text>;
  return hotels.map((place, index) => (
    <PlaceRow
      key={place.id}
      name={place.hotel.name}
      line={place.hotel.destinationName}
      chip={
        <StatusChip
          label={hotelRoleLabel(place.role)}
          tone={place.role === "primary" ? "info" : "neutral"}
          icon={null}
        />
      }
      contacts={hotelContacts(place)}
      notes={place.notes}
      isFirst={index === 0}
      onChange={onChange ? () => onChange(place) : undefined}
      testID={`hotel-${place.id}`}
    />
  ));
}

function Hotels({ wedding }: WeddingProps) {
  const { canChoose } = useWeddingPlacesPermissions(wedding);
  const places = useWeddingPlaces(wedding.id);
  const [isAdding, setIsAdding] = useState(false);
  const [changing, setChanging] = useState<WeddingHotel | null>(null);
  const hotels = places.data?.hotels ?? NO_HOTELS;
  // The likely role depends on the hotels there are, so nothing is added before they are known.
  const canAdd = canChoose && places.isSuccess;
  return (
    <>
      <ListPanel
        title="Hotels"
        query={places}
        add={canAdd ? { label: "Add a hotel", onPress: () => setIsAdding(true) } : undefined}
        testID="wedding-hotels"
      >
        <HotelRows hotels={hotels} onChange={canChoose ? setChanging : undefined} />
      </ListPanel>
      <AddHotelSheet
        wedding={wedding}
        hotels={hotels}
        open={isAdding}
        onClose={() => setIsAdding(false)}
      />
      <HotelPlaceSheet
        wedding={wedding}
        hotels={hotels}
        place={changing}
        onClose={() => setChanging(null)}
      />
    </>
  );
}

function Venues({ wedding }: WeddingProps) {
  const { canChoose, canEditVenues } = useWeddingPlacesPermissions(wedding);
  const places = useWeddingPlaces(wedding.id);
  const [target, setTarget] = useState<ExternalVenue | "new" | null>(null);
  const venues = places.data?.venues ?? NO_VENUES;
  return (
    <>
      <ListPanel
        title="Other venues"
        query={places}
        add={canChoose ? { label: "Add a venue", onPress: () => setTarget("new") } : undefined}
        testID="wedding-venues"
      >
        {venues.length === 0 ? (
          <Text tone="muted">Nothing outside the hotels, such as a temple or a lawn.</Text>
        ) : null}
        {venues.map((venue, index) => (
          <PlaceRow
            key={venue.id}
            name={venue.name}
            line={venueLine(venue)}
            contacts={venueContacts(venue)}
            notes={venue.notes}
            isFirst={index === 0}
            onChange={canEditVenues ? () => setTarget(venue) : undefined}
            testID={`venue-${venue.id}`}
          />
        ))}
      </ListPanel>
      <VenueSheet
        projectId={wedding.id}
        target={target}
        canRemove={canChoose}
        onClose={() => setTarget(null)}
      />
    </>
  );
}

/**
 * Where a wedding happens (TW-33, D-311): its hotels, each with what it is for and who to ring there, and
 * the venues outside them. Contacts show to those the server sends them to.
 *
 *   <WeddingPlaces wedding={wedding} />
 */
export function WeddingPlaces({ wedding }: WeddingProps) {
  const { canOpen } = useWeddingPlacesPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!canOpen) {
    return isKnown ? (
      <EmptyState icon="lock" title="Where this wedding happens isn’t part of your role" />
    ) : (
      <Skeleton className="h-72 w-full rounded-3xl" />
    );
  }
  return (
    <Columns ratios={[1, 1]} gap={4.5} align="start">
      <Hotels wedding={wedding} />
      <Venues wedding={wedding} />
    </Columns>
  );
}
