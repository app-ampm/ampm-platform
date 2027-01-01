import type { RsvpWedding } from "@ampm/core";
import { cn, textStyles, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import { FULL_HEIGHT, Photo } from "@/components/site/photo";
import { placePhoto } from "@/components/site/photo-files";

import { CoupleName, coupleSize } from "./couple-name";
import { PlaceFade } from "./place-fade";
import { useRsvpCopy } from "./rsvp-copy";
import { placeOf, weddingDays } from "./rsvp-format";

/** Where the palace stands in the lake's photograph, for a box narrower than the picture's own frame is meant for. */
const NARROW: Partial<Record<PhotoName, PhotoFrame>> = { lake: { left: 80, top: 50 } };

/** The photograph of a wedding's place, and which part of it a narrow box shows. */
export function narrowPlace(
  city: string | null,
): Pick<Parameters<typeof Photo>[0], "name" | "frame"> {
  const name = placePhoto(city);
  return { name, frame: NARROW[name] };
}

/** Beside the page at a desk (ARsvp2): whose wedding, where and when, over the place at dusk. */
export function WeddingPanel({ wedding }: { readonly wedding: RsvpWedding }) {
  const { locale } = useRsvpCopy();
  const lines = [placeOf(wedding), weddingDays(wedding, locale)].filter(Boolean);
  return (
    <aside className="sticky top-0 hidden h-screen w-1/3 max-w-80 shrink-0 overflow-hidden lg:block xl:max-w-96">
      {/* Lazy: a phone, which shows none of this, then never loads it. */}
      <Photo {...narrowPlace(wedding.city)} sizes={FULL_HEIGHT} className="absolute inset-0" />
      <PlaceFade name="beside" />
      <div className="relative flex flex-col gap-5 px-8 pt-12 xl:px-11">
        <p
          className={cn(
            textStyles({ variant: "display" }),
            "break-words",
            coupleSize(wedding.name, "beside"),
          )}
        >
          <CoupleName name={wedding.name} />
        </p>
        <p className={cn(textStyles({ variant: "subheading" }), "text-pretty")}>
          {lines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
      </div>
    </aside>
  );
}
