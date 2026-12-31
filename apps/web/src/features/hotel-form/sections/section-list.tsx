import Link from "next/link";

import {
  HOTEL_FORM_SECTION_KEYS,
  type HotelFormDraftSections,
  type HotelFormSectionKey,
} from "@ampm/core";
import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { sectionPath } from "../hotel-form-routes";
import { SECTION_LOOK, sectionStatusOf } from "../section-status";
import { SECTION_TITLES, SECTIONS_COPY } from "../sections-copy";

const ITEM_STYLES = cn(
  focusRingStyles,
  "flex min-h-12 flex-row items-center justify-between gap-3 rounded-sm py-2",
  "web:transition-colors web:duration-base web:hover:bg-primary/5 web:motion-reduce:transition-none",
);

/** One section: its title, a gold tick once it is done, the one on screen in ivory with a gold line under it. */
function SectionItem({
  sectionKey,
  sections,
  isCurrent,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly sections: HotelFormDraftSections;
  readonly isCurrent: boolean;
}) {
  const status = sectionStatusOf(sections[sectionKey]);
  return (
    <li className={cn("border-b", isCurrent ? "border-brand" : "border-subtle")}>
      <Link
        href={sectionPath(sectionKey)}
        aria-current={isCurrent ? "page" : undefined}
        className={ITEM_STYLES}
      >
        <span className={textStyles({ variant: "label", tone: isCurrent ? "primary" : "body" })}>
          {SECTION_TITLES[sectionKey].title}
          <span className="sr-only">{`, ${SECTIONS_COPY.status[status]}`}</span>
        </span>
        {SECTION_LOOK[status] === "done" ? (
          <SiteIcon name="check" className="size-4 text-accent" />
        ) : null}
      </Link>
    </li>
  );
}

/**
 * The form's seven sections beside the one on screen, from a desk: a way to each, and which are done. On
 * a phone and a tablet the page's own way back and Next lead between them.
 *
 *   <SectionList current="venues" sections={draft.sections} />
 */
export function SectionList({
  current,
  sections,
}: {
  readonly current: HotelFormSectionKey;
  readonly sections: HotelFormDraftSections;
}) {
  return (
    <nav aria-label={SECTIONS_COPY.nav.all} className="hidden lg:block">
      <ol className="flex flex-col border-t border-subtle">
        {HOTEL_FORM_SECTION_KEYS.map((key) => (
          <SectionItem key={key} sectionKey={key} sections={sections} isCurrent={key === current} />
        ))}
      </ol>
    </nav>
  );
}
