import type { PublicDestinationView } from "@ampm/core";
import { cardStyles, cn, listItemStyles, sceneFor, textStyles } from "@ampm/ui/styles";

import { ButtonLink, Eyebrow, GlowOrbs, PhotoPlaceholder, SiteContainer } from "@/components/site";

import { DESTINATION_COPY, planDestinationHref } from "./destinations-content";
import { DESTINATION_HEADING_ID, DESTINATION_HOTELS_ID } from "./destinations-ids";
import { HotelPhoto } from "./hotel-photo";

type Hotels = PublicDestinationView["hotels"];

interface ShowcaseHotelsProps {
  readonly hotels: Hotels;
  /** The destination, whose drawings stand in for the covers AMPM has not cleared. */
  readonly place: string;
}

/**
 * The hotels AMPM works with here (PUB-04): flat rows inside the card (a panel inside a panel is a flat
 * tint), each with its cover or a drawing of the place, and the name in Gilda.
 * Names and photos only: no rate, room or contact, and no hotel page on the public site.
 */
function ShowcaseHotels({ hotels, place }: ShowcaseHotelsProps) {
  return (
    <div className="flex flex-col gap-3">
      <Eyebrow size="md" className="pt-1.5">
        <span id={DESTINATION_HOTELS_ID}>{DESTINATION_COPY.hotelsLabel}</span>
      </Eyebrow>
      <ul aria-labelledby={DESTINATION_HOTELS_ID} className="flex flex-col gap-2.5">
        {hotels.map((hotel) => (
          <li key={hotel.name} className={cn(listItemStyles({ tone: "flat" }), "gap-3.5 p-2.5")}>
            <HotelPhoto
              url={hotel.coverUrl}
              label={DESTINATION_COPY.hotelPhoto(hotel.name)}
              scene={sceneFor(place, hotel.name)}
              className="h-12 w-16 shrink-0 rounded-sm md:rounded-sm"
            />
            <span className={textStyles({ variant: "heading" })}>{hotel.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** When to go and how to get there, each only when the team has written it. */
function Practicalities({ destination }: { readonly destination: PublicDestinationView }) {
  const written: { readonly label: string; readonly text: string | null }[] = [
    { label: DESTINATION_COPY.bestSeason, text: destination.bestSeason },
    { label: DESTINATION_COPY.gettingThere, text: destination.gettingThere },
  ];
  const facts = written.filter((fact): fact is { label: string; text: string } =>
    Boolean(fact.text),
  );
  if (facts.length === 0) return null;
  return (
    <dl className="flex flex-col gap-4">
      {facts.map((fact) => (
        <div key={fact.label} className="flex flex-col gap-1">
          <dt className={textStyles({ variant: "eyebrow", tone: "muted" })}>{fact.label}</dt>
          <dd className={textStyles({ variant: "body", tone: "body" })}>{fact.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The text half of the card: eyebrow, name, what it offers, the practicalities, hotels and the action. */
function DestinationDetails({ destination }: { readonly destination: PublicDestinationView }) {
  return (
    <div className="flex flex-col gap-5 px-2 pb-3 md:gap-5.5 md:p-7 lg:pl-0">
      <Eyebrow size="md" className="text-brand">
        {destination.region ?? DESTINATION_COPY.eyebrow}
      </Eyebrow>
      <h1
        id={DESTINATION_HEADING_ID}
        className={cn(textStyles({ variant: "display" }), "text-5xl md:text-6xl")}
      >
        {destination.name}
      </h1>
      {destination.description ? (
        <p className={cn(textStyles({ variant: "body", tone: "body" }), "md:text-lg")}>
          {destination.description}
        </p>
      ) : null}
      <Practicalities destination={destination} />
      {destination.hotels.length > 0 ? (
        <ShowcaseHotels hotels={destination.hotels} place={destination.name} />
      ) : null}
      <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{DESTINATION_COPY.note}</p>
      <ButtonLink href={planDestinationHref(destination.name)} size="lg" className="mt-1">
        {DESTINATION_COPY.action(destination.name)}
      </ButtonLink>
    </div>
  );
}

/**
 * One destination's page (PUB-04, D-241): the W4 featured-destination card for this place, with the photo
 * on the left and, on the right, its region, name, description, when to go and how to get there, the
 * hotels AMPM shows there and the gold "Plan <name> with AMPM", which opens the enquiry with the place
 * written in. A link back to every destination sits above it.
 */
export function DestinationPage({ destination }: { readonly destination: PublicDestinationView }) {
  return (
    <>
      <GlowOrbs />
      <SiteContainer className="gap-6 pb-14 pt-10 md:gap-10 md:pb-24 md:pt-20">
        <ButtonLink href="/destinations" variant="ghost" size="sm" className="self-start">
          {`← ${DESTINATION_COPY.back}`}
        </ButtonLink>
        <section
          aria-labelledby={DESTINATION_HEADING_ID}
          className={cn(
            cardStyles({ padding: "none" }),
            "gap-6 rounded-2xl p-3 md:rounded-2xl md:p-5 lg:grid lg:grid-cols-2 lg:gap-10",
          )}
        >
          <PhotoPlaceholder
            scene={sceneFor(destination.name)}
            place={destination.name}
            className="h-64 w-full rounded-lg md:h-96 md:rounded-xl lg:h-full lg:min-h-96"
          />
          <DestinationDetails destination={destination} />
        </section>
      </SiteContainer>
    </>
  );
}
