import type { ReactNode } from "react";

import type { HotelFormDraftSections, HotelFormMissingItem, HotelFormSectionKey } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

import { ButtonLink } from "@/components/site/button-link";

import { formIvoryStyles, formPanelStyles } from "../form-card.styles";
import { sectionPath } from "../hotel-form-routes";
import { SectionLinks } from "../section-links";
import { MissingItemLinks } from "./missing-item-links";
import { REVIEW_COPY as COPY } from "./review-copy";

const MISSING_HEADING_ID = "hf-missing-heading";
const PANEL_HEADING = textStyles({ variant: "subheading", tone: "primary" });

/** A quiet panel of what does not hold the form back: its icon and its words. */
function QuietNotice({
  icon,
  children,
}: {
  readonly icon: SiteIconName;
  readonly children: ReactNode;
}) {
  return (
    <div className={cn(formPanelStyles, "flex-row gap-3.5 md:gap-4")}>
      <SiteIcon name={icon} className="mt-0.5 text-accent" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">{children}</div>
    </div>
  );
}

/** The sections not finished and not listed above, which only warn. */
function UnfinishedNotice({ sections }: { readonly sections: readonly HotelFormSectionKey[] }) {
  if (sections.length === 0) return null;
  return (
    <QuietNotice icon="alert-circle">
      <h3 className={PANEL_HEADING}>{COPY.incomplete.heading}</h3>
      <p className={textStyles({ variant: "bodySmall", tone: "body" })}>{COPY.incomplete.body}</p>
      <SectionLinks sections={sections} />
    </QuietNotice>
  );
}

/** What the form cannot be sent without, on the page's ivory card, each a link to its section. */
function MissingCard({
  items,
  first,
  sections,
}: Pick<MissingPanelProps, "items" | "sections"> & { readonly first: HotelFormMissingItem }) {
  return (
    <div className={cn(formIvoryStyles, "gap-4.5")}>
      <h2
        id={MISSING_HEADING_ID}
        className={cn(textStyles({ variant: "heading" }), "text-pretty lg:text-5xl")}
      >
        {COPY.missing.heading(items.length)}
      </h2>
      <MissingItemLinks items={items} sections={sections} />
      <ButtonLink href={sectionPath(first.section)} size="lg" fullWidth>
        {COPY.missing.fill}
      </ButtonLink>
    </div>
  );
}

export interface MissingPanelProps {
  readonly items: readonly HotelFormMissingItem[];
  /** Sections not complete: a warning only, empty sections never block a submit. */
  readonly incomplete: readonly HotelFormSectionKey[];
  readonly sections: HotelFormDraftSections;
}

/**
 * What the form still needs: "One thing is missing" on ivory, core's missing items for the request's kind
 * each a link to its section, with "Fill it in" to the first of them; or that nothing is missing, on a
 * quiet panel; then the other sections not finished, which only warn.
 *
 *   <MissingPanel items={missingItemsOf(draft)} incomplete={incompleteSectionsOf(draft)} sections={draft.sections} />
 */
export function MissingPanel({ items, incomplete, sections }: MissingPanelProps) {
  const first = items[0];
  // A section with an item above is already listed there.
  const warned = incomplete.filter((key) => !items.some((item) => item.section === key));
  return (
    <section aria-labelledby={MISSING_HEADING_ID} className="flex min-w-0 flex-col gap-6">
      {first === undefined ? (
        <QuietNotice icon="check">
          <h2 id={MISSING_HEADING_ID} className={PANEL_HEADING}>
            {COPY.missing.none}
          </h2>
        </QuietNotice>
      ) : (
        <MissingCard items={items} first={first} sections={sections} />
      )}
      <UnfinishedNotice sections={warned} />
    </section>
  );
}
