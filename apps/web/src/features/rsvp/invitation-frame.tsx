import type { ReactNode } from "react";
import type { RsvpWedding } from "@ampm/core";

import { FULL_HEIGHT, Photo } from "@/components/site/photo";
import { placePhoto } from "@/components/site/photo-files";

import { PlaceFade } from "./place-fade";
import { narrowPlace } from "./wedding-panel";

/**
 * The place at dusk behind the invitation: across the window at a desk, over the upper part of a phone. Two boxes, since
 * a narrow one shows another part of the picture; lazy, so that only the one on screen is loaded.
 */
function Place({ city }: Pick<RsvpWedding, "city">) {
  return (
    // Absolute: the photograph lies behind the words. Sticky at a desk, so it stays while a long notice is read.
    <div className="absolute inset-0">
      <div className="relative h-screen overflow-hidden lg:sticky lg:top-0">
        <div className="relative h-130 md:h-160 lg:hidden">
          <Photo {...narrowPlace(city)} sizes={FULL_HEIGHT} className="size-full" />
          <PlaceFade name="invitationPhone" />
        </div>
        <Photo name={placePhoto(city)} sizes={FULL_HEIGHT} className="hidden size-full lg:block" />
        <PlaceFade name="invitation" className="hidden lg:block" />
      </div>
    </div>
  );
}

export interface InvitationFrameProps extends Pick<RsvpWedding, "city"> {
  readonly headingId: string;
  /** Over the picture, on the right: the language switch. */
  readonly corner: ReactNode;
  readonly children: ReactNode;
}

/**
 * The page an invitation opens on: a full photograph of the place, with the words at its foot (ARsvp1, AmRsvp1).
 *
 *   <InvitationFrame city="Udaipur" headingId="rsvp-welcome" corner={<LanguageSwitch />}>…</InvitationFrame>
 */
export function InvitationFrame({ city, headingId, corner, children }: InvitationFrameProps) {
  return (
    <section
      aria-labelledby={headingId}
      className="relative flex min-h-screen flex-1 flex-col justify-between gap-24 px-5 pb-7 pt-5 md:px-10 md:pt-10 lg:pb-16 xl:px-18"
    >
      <Place city={city} />
      <div className="relative self-end">{corner}</div>
      <div className="relative flex w-full max-w-2xl flex-col items-start gap-4 lg:gap-5">
        {children}
      </div>
    </section>
  );
}
