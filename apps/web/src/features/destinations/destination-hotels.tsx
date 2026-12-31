import type { PublicDestinationView } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { ACCESS_HREF, Band, ButtonLink, SectionHeading } from "@/components/site";

import { DESTINATION_COPY as COPY } from "./destinations-content";
import { DESTINATION_HOTELS_ID, SEE_HOTELS_ID } from "./destinations-ids";
import { HotelPhoto } from "./hotel-photo";

type Hotels = PublicDestinationView["hotels"];

/**
 * The hotels AMPM shows here, once one of them has a photograph cleared for the public. Names and photos only: no rate,
 * room or contact, and no hotel page on the public site.
 */
export function DestinationHotels({ hotels }: { readonly hotels: Hotels }) {
  if (!hotels.some((hotel) => hotel.coverUrl !== null)) return null;
  return (
    <Band ground="paper" labelledBy={DESTINATION_HOTELS_ID} className="gap-8 md:gap-10 xl:py-21">
      <SectionHeading id={DESTINATION_HOTELS_ID}>{COPY.hotelsTitle}</SectionHeading>
      <ul className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-5">
        {hotels.map((hotel) => (
          <li key={hotel.name} className="flex flex-col gap-4">
            <HotelPhoto
              url={hotel.coverUrl}
              label={COPY.hotelPhoto(hotel.name)}
              className="h-64 w-full rounded-xs"
            />
            <h3 className={cn(textStyles({ variant: "heading" }), "text-3xl")}>{hotel.name}</h3>
          </li>
        ))}
      </ul>
    </Band>
  );
}

/** Where the rest is: every hotel with its rooms, venues and rates, for those AMPM has opened an account for. */
export function SeeTheHotels({ hotels }: { readonly hotels: Hotels }) {
  return (
    <Band
      ground="gold"
      labelledBy={SEE_HOTELS_ID}
      className="gap-6 md:py-16 lg:flex-row lg:items-center lg:justify-between lg:gap-12 xl:py-16"
    >
      <div className="flex max-w-3xl flex-col gap-3.5">
        <SectionHeading id={SEE_HOTELS_ID}>{COPY.seeTitle}</SectionHeading>
        <p className={textStyles()}>{COPY.seeText(hotels.map((hotel) => hotel.name))}</p>
      </div>
      <ButtonLink href={ACCESS_HREF} variant="ink" size="lg" className="self-start lg:self-auto">
        {COPY.seeHotels}
      </ButtonLink>
    </Band>
  );
}
