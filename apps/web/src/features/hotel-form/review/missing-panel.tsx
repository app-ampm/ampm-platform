import type { ReactNode } from "react";

import type { HotelFormDraftSections, HotelFormMissingItem, HotelFormSectionKey } from "@ampm/core";
import { calloutStyles, cn, textStyles, type CalloutLook } from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

import { ButtonLink } from "@/components/site/button-link";

import { sectionPath } from "../hotel-form-routes";
import { SectionLinks } from "../section-links";
import { MissingItemLinks } from "./missing-item-links";
import { REVIEW_COPY as COPY } from "./review-copy";

const MISSING_HEADING_ID = "hf-missing-heading";
const HEADING_STYLES = cn(textStyles({ variant: "subheading", tone: "primary" }), "text-lg");

/** One notice of the panel: its icon, its words, and what stands at its end (under them on a phone). */
function PanelNotice({
  look,
  icon,
  action,
  children,
}: {
  readonly look: CalloutLook;
  readonly icon: SiteIconName;
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div
      className={cn(
        calloutStyles({ look }),
        "flex-col text-primary md:flex-row md:items-center md:px-6",
      )}
    >
      <div className="flex min-w-0 flex-1 flex-row items-start gap-3.5">
        <SiteIcon name={icon} className="mt-0.5 size-5.5" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</div>
      </div>
      {action}
    </div>
  );
}

/** The sections not finished and not listed above, which only warn. */
function UnfinishedNotice({ sections }: { readonly sections: readonly HotelFormSectionKey[] }) {
  if (sections.length === 0) return null;
  return (
    <PanelNotice look="note" icon="circle">
      <h3 className={HEADING_STYLES}>{COPY.incomplete.heading}</h3>
      <p className={textStyles({ tone: "primary" })}>{COPY.incomplete.body}</p>
      <SectionLinks sections={sections} />
    </PanelNotice>
  );
}

export interface MissingPanelProps {
  readonly items: readonly HotelFormMissingItem[];
  /** Sections not complete: a warning only, empty sections never block a submit. */
  readonly incomplete: readonly HotelFormSectionKey[];
  readonly sections: HotelFormDraftSections;
}

/**
 * What the form still needs (Hotel-4-Review): "One thing is missing" on gold, core's missing items for
 * the request's kind each a link to its section, with "Fill it in" to the first of them; or that nothing
 * is missing, on deep peacock; then the other sections not finished, which only warn.
 *
 *   <MissingPanel items={missingItemsOf(draft)} incomplete={incompleteSectionsOf(draft)} sections={draft.sections} />
 */
export function MissingPanel({ items, incomplete, sections }: MissingPanelProps) {
  const first = items[0];
  // A section with an item above is already listed there.
  const warned = incomplete.filter((key) => !items.some((item) => item.section === key));
  return (
    <section aria-labelledby={MISSING_HEADING_ID} className="flex flex-col gap-3">
      {first === undefined ? (
        <PanelNotice look="good" icon="check">
          <h2 id={MISSING_HEADING_ID} className={HEADING_STYLES}>
            {COPY.missing.none}
          </h2>
        </PanelNotice>
      ) : (
        <PanelNotice
          look="needs"
          icon="pencil"
          action={
            <ButtonLink href={sectionPath(first.section)} className="md:self-center">
              {COPY.missing.fill}
            </ButtonLink>
          }
        >
          <h2 id={MISSING_HEADING_ID} className={HEADING_STYLES}>
            {COPY.missing.heading(items.length)}
          </h2>
          <MissingItemLinks items={items} sections={sections} />
        </PanelNotice>
      )}
      <UnfinishedNotice sections={warned} />
    </section>
  );
}
