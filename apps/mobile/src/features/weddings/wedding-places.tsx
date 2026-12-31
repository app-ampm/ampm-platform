import { useState } from "react";

import { useMe, useWeddingPlaces } from "@ampm/api-client";
import type { ExternalVenue, WeddingHotel, WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Grid, Skeleton, Stack, Text } from "@ampm/ui";

import { AddHotelSheet } from "./add-hotel-sheet";
import { HotelPlaceSheet } from "./hotel-place-sheet";
import { ListSection } from "./list-section";
import { PlaceTile, type PlaceContact } from "./place-tile";
import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";
import { VenueSheet } from "./venue-sheet";
import { WeddingHead } from "./wedding-head";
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

/** Two beside each other from a tablet up, as a wedding's functions stand (AFuncsTeam). */
const TWO = { base: 1, md: 2, lg: 2 } as const;

type Opened<Place> = { readonly place: Place } | "new" | null;

interface HotelTilesProps {
  readonly hotels: readonly WeddingHotel[];
  /** Opens one to change; left out for a reader who may not. */
  readonly onChange: ((place: WeddingHotel) => void) | undefined;
}

function HotelTiles({ hotels, onChange }: HotelTilesProps) {
  if (hotels.length === 0) return <Text tone="muted">No hotel chosen yet.</Text>;
  return (
    <Grid columns={TWO} gap={4}>
      {hotels.map((place) => (
        <PlaceTile
          key={place.id}
          name={place.hotel.name}
          line={place.hotel.destinationName}
          role={hotelRoleLabel(place.role)}
          contacts={hotelContacts(place)}
          notes={place.notes}
          onChange={onChange ? () => onChange(place) : undefined}
          testID={`hotel-${place.id}`}
        />
      ))}
    </Grid>
  );
}

interface HotelsProps extends WeddingProps {
  readonly opened: Opened<WeddingHotel>;
  readonly onOpen: (next: Opened<WeddingHotel>) => void;
}

function Hotels({ wedding, opened, onOpen }: HotelsProps) {
  const { canChoose } = useWeddingPlacesPermissions(wedding);
  const places = useWeddingPlaces(wedding.id);
  const hotels = places.data?.hotels ?? NO_HOTELS;
  const sheet = { wedding, hotels, onClose: () => onOpen(null) };
  return (
    <>
      <ListSection title="Hotels" query={places} testID="wedding-hotels">
        <HotelTiles
          hotels={hotels}
          onChange={canChoose ? (place) => onOpen({ place }) : undefined}
        />
      </ListSection>
      <AddHotelSheet {...sheet} open={opened === "new"} />
      <HotelPlaceSheet
        {...sheet}
        place={opened === null || opened === "new" ? null : opened.place}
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
      <ListSection
        title="Other venues"
        query={places}
        add={canChoose ? { label: "Add a venue", onPress: () => setTarget("new") } : undefined}
        testID="wedding-venues"
      >
        {venues.length === 0 ? (
          <Text tone="muted">Nothing outside the hotels, such as a temple or a lawn.</Text>
        ) : (
          <Grid columns={TWO} gap={4}>
            {venues.map((venue) => (
              <PlaceTile
                key={venue.id}
                name={venue.name}
                line={venueLine(venue)}
                contacts={venueContacts(venue)}
                notes={venue.notes}
                onChange={canEditVenues ? () => setTarget(venue) : undefined}
                testID={`venue-${venue.id}`}
              />
            ))}
          </Grid>
        )}
      </ListSection>
      <VenueSheet
        projectId={wedding.id}
        target={target}
        canRemove={canChoose}
        onClose={() => setTarget(null)}
      />
    </>
  );
}

function PlacesPage({ wedding }: WeddingProps) {
  const { canChoose } = useWeddingPlacesPermissions(wedding);
  const places = useWeddingPlaces(wedding.id);
  const [opened, setOpened] = useState<Opened<WeddingHotel>>(null);
  // The likely role depends on the hotels there are, so nothing is added before they are known.
  const canAdd = canChoose && places.isSuccess;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="hotels"
        title="Hotels and venues"
        actions={
          canAdd ? (
            <Button onPress={() => setOpened("new")} testID="wedding-hotels-add">
              Add a hotel
            </Button>
          ) : undefined
        }
      />
      <Stack gap={12}>
        <Hotels wedding={wedding} opened={opened} onOpen={setOpened} />
        <Venues wedding={wedding} />
      </Stack>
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
  if (canOpen) return <PlacesPage wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="hotels" title="Hotels and venues" />
      {isKnown ? (
        <EmptyState icon="lock" title="Where this wedding happens isn’t part of your role" />
      ) : (
        <Skeleton className="h-72 w-full" />
      )}
    </>
  );
}
