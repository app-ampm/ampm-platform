import Link from "next/link";

import type { HotelFormDraftSections, HotelFormMissingItem } from "@ampm/core";
import { cn, linkLabelStyles, linkStyles } from "@ampm/ui/styles";

import { sectionPath } from "../hotel-form-routes";
import { REVIEW_COPY as COPY } from "./review-copy";
import { missingItemWhere } from "./review.form";

const LINK_STYLES = cn(
  linkStyles({ variant: "standalone" }),
  linkLabelStyles({ variant: "standalone" }),
);

/**
 * Each item the form still needs, a link to its section saying where it is and what to do.
 *
 *   <MissingItemLinks items={missingItemsOf(draft)} sections={draft.sections} />
 */
export function MissingItemLinks({
  items,
  sections,
}: {
  readonly items: readonly HotelFormMissingItem[];
  readonly sections: HotelFormDraftSections;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item, place) => (
        <li key={`${item.section}.${item.field ?? ""}.${place}`}>
          <Link href={sectionPath(item.section)} className={LINK_STYLES}>
            {COPY.missing.item(missingItemWhere(item, sections), item.message)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
