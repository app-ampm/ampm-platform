import Link from "next/link";

import type { PublicDestinationView } from "@ampm/core";
import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { Band, SectionHeading } from "@/components/site";

import { DESTINATIONS_COPY, DESTINATION_COPY, destinationHref } from "./destinations-content";
import { COMPARE_HEADING_ID } from "./destinations-ids";

type Facts = Pick<PublicDestinationView, "slug" | "name" | "bestSeason" | "gettingThere">;

const CELL =
  "block py-1 md:table-cell md:border-t md:border-subtle md:py-5 md:pr-6 md:align-baseline";

function PlaceName({ slug, name }: Pick<Facts, "slug" | "name">) {
  return (
    <Link
      href={destinationHref(slug)}
      className={cn(
        textStyles({ variant: "heading" }),
        "rounded-sm text-3xl underline decoration-transparent decoration-1 underline-offset-8 web:hover:decoration-current",
        focusRingStyles,
      )}
    >
      {name}
    </Link>
  );
}

/** What the team wrote, under its own label on a phone, where the columns stand one under the other. */
function FactCell({ label, text }: { readonly label: string; readonly text: string | null }) {
  return (
    <td className={cn(textStyles(), CELL, !text && "max-md:hidden")}>
      <span
        aria-hidden
        className={cn(textStyles({ variant: "bodySmall", tone: "muted" }), "block md:hidden")}
      >
        {label}
      </span>
      {text}
    </td>
  );
}

/**
 * The places beside each other, by what the team wrote about each: when to go and how to get there. Left out while
 * nothing is written, or while the API cannot say.
 */
export function CompareSection({ places }: { readonly places: readonly Facts[] }) {
  const written = places.filter((place) => place.bestSeason ?? place.gettingThere);
  if (written.length < 2) return null;
  return (
    <Band ground="ivory" labelledBy={COMPARE_HEADING_ID} className="gap-8 md:gap-10">
      <SectionHeading id={COMPARE_HEADING_ID}>{DESTINATIONS_COPY.compareTitle}</SectionHeading>
      <table aria-labelledby={COMPARE_HEADING_ID} className="block w-full md:table">
        <thead className="hidden md:table-header-group">
          <tr>
            {[
              DESTINATIONS_COPY.destination,
              DESTINATION_COPY.bestSeason,
              DESTINATION_COPY.gettingThere,
            ].map((column) => (
              <th
                key={column}
                scope="col"
                className={cn(
                  textStyles({ variant: "bodySmall", tone: "muted" }),
                  "w-1/3 pb-3 text-left font-normal",
                )}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block border-b border-subtle md:table-row-group">
          {written.map((place) => (
            <tr
              key={place.slug}
              className="block border-t border-subtle py-4 md:table-row md:border-t-0"
            >
              <th scope="row" className={cn(CELL, "text-left font-normal")}>
                <PlaceName slug={place.slug} name={place.name} />
              </th>
              <FactCell label={DESTINATION_COPY.bestSeason} text={place.bestSeason} />
              <FactCell label={DESTINATION_COPY.gettingThere} text={place.gettingThere} />
            </tr>
          ))}
        </tbody>
      </table>
    </Band>
  );
}
