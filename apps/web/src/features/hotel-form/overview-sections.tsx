import Link from "next/link";

import {
  HOTEL_FORM_SECTION_KEYS,
  hotelFormStateOf,
  type HotelFormDraftSections,
  type HotelFormSectionKey,
} from "@ampm/core";
import { cn, focusRingStyles, skeletonStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { partHeadingStyles, partStyles, ruledListStyles } from "./form-card.styles";
import { FormButton, FormNotice } from "./form-parts";
import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { sectionPath } from "./hotel-form-routes";
import { lastSavedLine } from "./last-saved";
import { OVERVIEW_COPY as COPY } from "./overview-copy";
import { PendingLine } from "./pending-line";
import { nextSectionToDo, SECTION_LOOK, sectionStatusOf } from "./section-status";
import type { HeldPending } from "./sections/held-section";
import type { HeldSections } from "./sections/held-sections";
import { useHeldStatuses } from "./sections/use-held-sections";
import { SECTION_TITLES, SECTIONS_COPY } from "./sections-copy";
import { StateWords } from "./state-words";
import type { DraftView } from "./use-hotel-form-flow";

/*
 * HF-04's form (D-190 §5; plan §4.4; AHotelForm): the seven sections with their status and who
 * saved each last, each a link to its page; a section left with changes not saved yet says so (review
 * fix E1).
 */

const ROW_STYLES = cn(
  focusRingStyles,
  "group flex min-h-16 flex-row items-center gap-3 rounded-sm py-3 md:min-h-17 md:gap-5",
  "web:transition-colors web:duration-base web:hover:bg-primary/5 web:motion-reduce:transition-none",
);

interface SectionRowProps {
  readonly sectionKey: HotelFormSectionKey;
  readonly sections: HotelFormDraftSections;
  readonly pending: HeldPending | undefined;
  /** The first section still to do while the form takes answers: the one to carry on with. */
  readonly isNext: boolean;
}

/** Who saved the section last, or what it asks while nothing is saved; and what waits to be saved. */
function SectionWords({ sectionKey, sections, pending }: Omit<SectionRowProps, "isNext">) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={textStyles({ variant: "subheading", tone: "primary" })}>
        {SECTION_TITLES[sectionKey].title}
      </span>
      <span className={textStyles({ variant: "bodySmall", tone: "body" })}>
        {lastSavedLine(sections[sectionKey]) ?? COPY.sections.about[sectionKey]}
      </span>
      {pending ? <PendingLine pending={pending} /> : null}
    </span>
  );
}

/** One section, the whole row its link: its words, how far it has got, the way in. */
function SectionRow({ isNext, ...section }: SectionRowProps) {
  const status = sectionStatusOf(section.sections[section.sectionKey]);
  return (
    <li className="border-t border-subtle">
      <Link href={sectionPath(section.sectionKey)} className={ROW_STYLES}>
        <SectionWords {...section} />
        <StateWords look={isNext ? "todo" : SECTION_LOOK[status]} className="shrink-0">
          {SECTIONS_COPY.status[status]}
        </StateWords>
        <SiteIcon name="arrow-right" className="size-4.5 text-accent" />
      </Link>
    </li>
  );
}

/** The seven sections while the draft loads: rows of skeleton, the words for screen readers. */
function SectionsLoading() {
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className={textStyles({ variant: "bodySmall", tone: "muted" })}>
        {COPY.sections.loading}
      </p>
      {HOTEL_FORM_SECTION_KEYS.map((key) => (
        <div
          key={key}
          aria-hidden
          className={cn(skeletonStyles({ shape: "text" }), "h-12 w-full")}
        />
      ))}
    </div>
  );
}

/** The sections could not be read: why, and Try again. */
function SectionsFailed({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <FormNotice notice={{ message, retryAt: null, isReload: false }} />
      <FormButton variant="secondary" onClick={onRetry}>
        {HOTEL_FORM_COPY.errors.retry}
      </FormButton>
    </div>
  );
}

/**
 * The form's seven sections as ruled rows, with their status and a way to each, saying which still have
 * changes not saved (`sections`, the layout's held sections); while the draft loads, skeleton rows; when
 * it could not load, why, with Try again.
 *
 *   <OverviewSections draft={flow.draft} sections={site.sections} />
 */
export function OverviewSections({
  draft,
  sections,
}: {
  readonly draft: DraftView;
  readonly sections?: HeldSections | undefined;
}) {
  const pending = useHeldStatuses(sections);
  if (draft.error) return <SectionsFailed message={draft.error} onRetry={draft.retry} />;
  if (draft.data === undefined) return draft.isLoading ? <SectionsLoading /> : null;
  const { request, sections: drafted } = draft.data;
  const next = hotelFormStateOf(request.status) === "ready" ? nextSectionToDo(drafted) : null;
  return (
    <section aria-labelledby="hf-sections-heading" className={cn(partStyles, "gap-4 md:gap-4.5")}>
      <h2 id="hf-sections-heading" className={partHeadingStyles}>
        {COPY.sections.heading}
      </h2>
      <ol className={ruledListStyles}>
        {HOTEL_FORM_SECTION_KEYS.map((key) => (
          <SectionRow
            key={key}
            sectionKey={key}
            sections={drafted}
            pending={pending[key]}
            isNext={key === next}
          />
        ))}
      </ol>
    </section>
  );
}
