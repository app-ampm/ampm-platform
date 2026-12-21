import type { PublicDestinationView } from "@ampm/core";
import { cn, sceneFor, textStyles } from "@ampm/ui/styles";

import { Band } from "@/components/site";

import { DESTINATION_COPY } from "./destinations-content";
import { DESTINATION_DETAILS_ID, DESTINATION_HOTELS_ID } from "./destinations-ids";
import { HotelPhoto } from "./hotel-photo";

const HEADING = cn(textStyles({ variant: "heading" }), "md:text-3xl");

interface Fact {
  readonly label: string;
  readonly text: string;
}

/** When to go and how to get there, each only when the team has written it. */
function factsOf(destination: PublicDestinationView): readonly Fact[] {
  const { bestSeason, gettingThere } = destination;
  return [
    ...(bestSeason ? [{ label: DESTINATION_COPY.bestSeason, text: bestSeason }] : []),
    ...(gettingThere ? [{ label: DESTINATION_COPY.gettingThere, text: gettingThere }] : []),
  ];
}

function Facts({ facts }: { readonly facts: readonly Fact[] }) {
  return (
    <dl className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-12">
      {facts.map((fact) => (
        <div key={fact.label} className="flex flex-col gap-2">
          <dt className={HEADING}>{fact.label}</dt>
          <dd className={cn(textStyles({ tone: "muted" }), "text-lg")}>{fact.text}</dd>
        </div>
      ))}
    </dl>
  );
}

interface HotelsProps {
  readonly hotels: PublicDestinationView["hotels"];
  /** The destination, whose drawings stand in for the covers AMPM has not cleared. */
  readonly place: string;
}

/**
 * The hotels AMPM shows here, once one of them has a photograph cleared for the public. Names and photos
 * only: no rate, room or contact, and no hotel page on the public site.
 */
function Hotels({ hotels, place }: HotelsProps) {
  return (
    <div className="flex flex-col gap-5">
      <h3 id={DESTINATION_HOTELS_ID} className={HEADING}>
        {DESTINATION_COPY.hotelsLabel}
      </h3>
      <ul
        aria-labelledby={DESTINATION_HOTELS_ID}
        className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-5 xl:gap-6"
      >
        {hotels.map((hotel) => (
          <li
            key={hotel.name}
            className="flex flex-col overflow-hidden rounded-xl bg-surface-elevated md:rounded-2xl"
          >
            <HotelPhoto
              url={hotel.coverUrl}
              label={DESTINATION_COPY.hotelPhoto(hotel.name)}
              scene={sceneFor(place, hotel.name)}
              className="h-52 w-full"
            />
            <p className={cn(textStyles({ variant: "heading" }), "px-5 py-4")}>{hotel.name}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * What the team has written about a place: when to go, how to get there, and its hotels with a cleared
 * photograph. Nothing at all while none of it is written; the opening already names the hotels.
 */
export function DestinationDetails({
  destination,
}: {
  readonly destination: PublicDestinationView;
}) {
  const facts = factsOf(destination);
  const hasPhotos = destination.hotels.some((hotel) => hotel.coverUrl !== null);
  if (facts.length === 0 && !hasPhotos) return null;
  return (
    <Band
      ground="paper"
      labelledBy={DESTINATION_DETAILS_ID}
      className="gap-10 pb-0 md:gap-14 md:pb-0 xl:pb-0"
    >
      <h2 id={DESTINATION_DETAILS_ID} className="sr-only">
        {DESTINATION_COPY.detailsLabel}
      </h2>
      {facts.length > 0 ? <Facts facts={facts} /> : null}
      {hasPhotos ? <Hotels hotels={destination.hotels} place={destination.name} /> : null}
    </Band>
  );
}
