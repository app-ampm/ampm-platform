import Link from "next/link";

import {
  HOTEL_FORM_SECTION_KEYS,
  type HotelFormDraftSections,
  type HotelFormSectionKey,
} from "@ampm/core";
import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { sectionPath } from "../hotel-form-routes";
import { SECTION_ICON, sectionStatusOf } from "../section-status";
import { SECTION_TITLES, SECTIONS_COPY } from "../sections-copy";

const ITEM_STYLES = cn(
  focusRingStyles,
  "flex min-h-12.5 flex-row items-center gap-3 rounded-xl px-4 py-2",
);

/** One section: how far it has got as an icon, its title, the one on screen a midnight pill. */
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
  const title = textStyles({ variant: isCurrent ? "subheading" : "label", tone: "primary" });
  return (
    <li>
      <Link
        href={sectionPath(sectionKey)}
        aria-current={isCurrent ? "page" : undefined}
        className={cn(
          ITEM_STYLES,
          isCurrent
            ? "on-night bg-surface"
            : "web:transition-colors web:duration-base web:hover:bg-primary/8 web:motion-reduce:transition-none",
        )}
      >
        <SiteIcon
          name={SECTION_ICON[status] ?? "circle"}
          className={cn("size-4.5", status === "not_started" ? "text-muted" : "text-accent")}
        />
        <span className={title}>
          {SECTION_TITLES[sectionKey].title}
          <span className="sr-only">{`, ${SECTIONS_COPY.status[status]}`}</span>
        </span>
      </Link>
    </li>
  );
}

/**
 * The form's seven sections beside the one on screen, from a desk (Hotel-3-Section): a way to each and
 * how far it has got. On a phone and a tablet the page's own Back and Next lead between them.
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
    <nav aria-label={SECTIONS_COPY.nav.all} className="hidden w-56 shrink-0 lg:block">
      <ol className="flex flex-col gap-1">
        {HOTEL_FORM_SECTION_KEYS.map((key) => (
          <SectionItem key={key} sectionKey={key} sections={sections} isCurrent={key === current} />
        ))}
      </ol>
    </nav>
  );
}
