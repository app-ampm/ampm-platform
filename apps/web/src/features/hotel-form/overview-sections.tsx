import Link from "next/link";

import {
  HOTEL_FORM_SECTION_KEYS,
  type HotelFormDraftSections,
  type HotelFormSectionKey,
} from "@ampm/core";
import { cn, focusRingStyles, skeletonStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { formCardStyles } from "./form-card.styles";
import { FormButton, FormNotice } from "./form-parts";
import { HOTEL_FORM_COPY } from "./hotel-form-copy";
import { sectionPath } from "./hotel-form-routes";
import { lastSavedLine } from "./last-saved";
import { OVERVIEW_COPY as COPY } from "./overview-copy";
import { PendingLine } from "./pending-line";
import { SectionStatusChip } from "./section-status-chip";
import { sectionStatusOf } from "./section-status";
import type { HeldPending } from "./sections/held-section";
import type { HeldSections } from "./sections/held-sections";
import { useHeldStatuses } from "./sections/use-held-sections";
import { SECTION_TITLES } from "./sections-copy";
import type { DraftView } from "./use-hotel-form-flow";

/*
 * HF-04's form (D-190 §5; plan §4.4; Hotel-2-Overview): the seven sections with their status and who
 * saved each last, each a link to its page; a section left with changes not saved yet says so (review
 * fix E1).
 */

const ROW_STYLES = cn(
  focusRingStyles,
  "flex min-h-20 flex-row items-center gap-3.5 rounded-sm py-3.5 md:gap-4.5",
  "web:transition-colors web:duration-base web:hover:bg-primary/8 web:motion-reduce:transition-none",
);

interface SectionRowProps {
  readonly sectionKey: HotelFormSectionKey;
  /** 1 to 7: its place in the form, drawn before its title. */
  readonly number: number;
  readonly sections: HotelFormDraftSections;
  readonly pending: HeldPending | undefined;
}

/** What a section asks (from a tablet), who saved it last, and what waits to be saved. */
function SectionWords({ sectionKey, sections, pending }: Omit<SectionRowProps, "number">) {
  const saved = lastSavedLine(sections[sectionKey]);
  const quiet = textStyles({ variant: "bodySmall", tone: "muted" });
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={cn(textStyles({ variant: "subheading", tone: "primary" }), "md:text-lg")}>
        {SECTION_TITLES[sectionKey].title}
      </span>
      <span className={cn(quiet, "hidden md:block")}>{SECTION_TITLES[sectionKey].lead}</span>
      {saved ? <span className={quiet}>{saved}</span> : null}
      {pending ? <PendingLine pending={pending} /> : null}
    </span>
  );
}

/** One section, the whole row its link: its number, its words, its status, the way in. */
function SectionRow({ number, ...section }: SectionRowProps) {
  const status = sectionStatusOf(section.sections[section.sectionKey]);
  return (
    <li className="border-b-1.5 border-subtle last:border-b-0">
      <Link href={sectionPath(section.sectionKey)} className={ROW_STYLES}>
        <span
          aria-hidden
          className={cn(
            textStyles({ variant: "heading", tone: "accent" }),
            "w-7 shrink-0 self-start text-3xl md:self-auto",
          )}
        >
          {number}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:items-center md:gap-4">
          <SectionWords {...section} />
          <SectionStatusChip status={status} className="md:self-center" />
        </span>
        <SiteIcon name="chevron-right" className="size-5.5" />
      </Link>
    </li>
  );
}

/** The seven sections while the draft loads: rows of skeleton, the words for screen readers. */
function SectionsLoading() {
  return (
    <div className={cn(formCardStyles, "gap-3")}>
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
    <div className={cn(formCardStyles, "gap-3")}>
      <FormNotice notice={{ message, retryAt: null, isReload: false }} />
      <FormButton variant="secondary" onClick={onRetry}>
        {HOTEL_FORM_COPY.errors.retry}
      </FormButton>
    </div>
  );
}

/**
 * The form's seven sections on one card, with their status and a way to each, saying which still have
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
  const drafted = draft.data.sections;
  return (
    <section
      aria-labelledby="hf-sections-heading"
      className={cn(formCardStyles, "px-4.5 py-1 md:py-2.5")}
    >
      {/* Seen as the list under the bar; heard as the page's first part. */}
      <h2 id="hf-sections-heading" className="sr-only">
        {COPY.sections.heading}
      </h2>
      <ol className="flex flex-col">
        {HOTEL_FORM_SECTION_KEYS.map((key, place) => (
          <SectionRow
            key={key}
            number={place + 1}
            sectionKey={key}
            sections={drafted}
            pending={pending[key]}
          />
        ))}
      </ol>
    </section>
  );
}
