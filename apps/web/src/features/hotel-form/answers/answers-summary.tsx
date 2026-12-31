import Link from "next/link";

import {
  answerLinesOf,
  fileLinesOf,
  HOTEL_FORM_FILE_COPY,
  HOTEL_FORM_SECTION_KEYS,
  type AnswerLine,
  type HotelFormDraftSections,
  type HotelFormDraftView,
  type HotelFormFileView,
  type HotelFormSectionKey,
  type SectionAnswerLines,
} from "@ampm/core";
import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";

import { partHeadingStyles, partStyles } from "../form-card.styles";
import { sectionPath } from "../hotel-form-routes";
import { PendingLine } from "../pending-line";
import { REVIEW_COPY } from "../review/review-copy";
import { SECTION_LOOK, sectionStatusOf } from "../section-status";
import type { HeldPending } from "../sections/held-section";
import type { HeldStatuses } from "../sections/held-sections";
import { SECTION_TITLES, SECTIONS_COPY } from "../sections-copy";
import { StateWords } from "../state-words";
import { AnswerLines } from "./answer-lines";
import { ANSWERS_COPY as COPY } from "./answers-copy";

/** The summary's heading id: the page's h2 over the seven sections. */
export const ANSWERS_HEADING_ID = "hf-answers-heading";

/** A section's heading id in the summary, which the missing items and Change links point near. */
export const answersSectionId = (key: HotelFormSectionKey): string => `hf-answers-${key}`;

/** A section's answers: its own questions, then each row under its heading, or nothing yet. */
function SectionBody({ answers }: { readonly answers: SectionAnswerLines }) {
  if (answers.lines.length === 0 && answers.groups.length === 0)
    return <p className={textStyles({ tone: "muted" })}>{COPY.nothingYet}</p>;
  return (
    <div className="flex flex-col gap-6">
      {answers.lines.length > 0 ? <AnswerLines lines={answers.lines} /> : null}
      {answers.groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-1.5">
          <h4 className={textStyles({ variant: "subheading", tone: "primary" })}>
            {group.heading}
          </h4>
          <AnswerLines lines={group.lines} />
        </div>
      ))}
    </div>
  );
}

/** The section's kept files, under their own heading, apart from its answers (D-197). */
function SectionFiles({ lines }: { readonly lines: readonly AnswerLine[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className={textStyles({ variant: "subheading", tone: "primary" })}>
        {HOTEL_FORM_FILE_COPY.filesHeading}
      </h4>
      <AnswerLines lines={lines} />
    </div>
  );
}

/** Change, named after its section for a screen reader ("Change Rooms"). */
function ChangeLink({ sectionKey }: { readonly sectionKey: HotelFormSectionKey }) {
  return (
    <Link
      href={sectionPath(sectionKey)}
      className={cn(
        linkStyles({ variant: "standalone" }),
        linkLabelStyles({ variant: "standalone", tone: "primary" }),
        "min-w-touch shrink-0 justify-end text-sm",
      )}
    >
      {REVIEW_COPY.change}
      <span className="sr-only">{` ${SECTION_TITLES[sectionKey].title}`}</span>
    </Link>
  );
}

interface SectionProps {
  readonly sectionKey: HotelFormSectionKey;
  readonly sections: HotelFormDraftSections;
  readonly files: readonly HotelFormFileView[];
  readonly canEdit: boolean;
  readonly isChanged: boolean;
  /** Changes the person made in the section and not saved yet, which the answers below do not show. */
  readonly pending: HeldPending | undefined;
}

/** What the answers below do not show: changes not saved yet, and a colleague's change since. */
function SectionMarks({ isChanged, pending }: Pick<SectionProps, "isChanged" | "pending">) {
  return (
    <>
      {pending ? (
        <p>
          <PendingLine pending={pending} />
        </p>
      ) : null}
      {isChanged ? <p className={textStyles({ tone: "primary" })}>{COPY.changedLine}</p> : null}
    </>
  );
}

/** A section's title and status, a colleague's change marked, and Change at its end. */
function SectionHead({
  sectionKey,
  sections,
  canEdit,
  isChanged,
}: Pick<SectionProps, "sectionKey" | "sections" | "canEdit" | "isChanged">) {
  const status = sectionStatusOf(sections[sectionKey]);
  return (
    <div className="flex flex-row items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h3
          id={answersSectionId(sectionKey)}
          className={cn(textStyles({ variant: "heading" }), "text-2xl lg:text-3xl")}
        >
          {SECTION_TITLES[sectionKey].title}
        </h3>
        <div className="flex flex-row flex-wrap items-center gap-x-4.5 gap-y-1">
          <StateWords look={SECTION_LOOK[status]}>{SECTIONS_COPY.status[status]}</StateWords>
          {isChanged ? <StateWords look="todo">{COPY.changed}</StateWords> : null}
        </div>
      </div>
      {canEdit ? <ChangeLink sectionKey={sectionKey} /> : null}
    </div>
  );
}

/**
 * One section under a rule: its title, status and Change, a colleague's change and changes not saved yet
 * marked, its answers.
 */
function SectionAnswers(props: SectionProps) {
  const { sectionKey, sections, isChanged, pending } = props;
  const section = sections[sectionKey];
  const answers: SectionAnswerLines = answerLinesOf(sectionKey, section.answers);
  const refreshNote = answers.lines.filter(
    (line) => line.label === SECTIONS_COPY.refresh.noLongerOffered,
  );
  return (
    <article
      aria-labelledby={answersSectionId(sectionKey)}
      className="flex min-w-0 flex-col gap-4 border-t border-subtle pt-5 md:pt-6"
    >
      <SectionHead {...props} />
      <SectionMarks isChanged={isChanged} pending={pending} />
      {section.noChanges ? (
        <>
          <p className={textStyles({ tone: "body" })}>{COPY.noChanges}</p>
          {refreshNote.length > 0 ? <AnswerLines lines={refreshNote} /> : null}
        </>
      ) : (
        <SectionBody answers={answers} />
      )}
      <SectionFiles lines={fileLinesOf(sectionKey, props.files)} />
    </article>
  );
}

export interface AnswersSummaryProps {
  /** The draft's sections, and its files: each section lists its kept ones under Files. */
  readonly draft: Pick<HotelFormDraftView, "sections" | "files">;
  /** Change links to each section's page (HF-06, while the form takes answers); none on HF-07. */
  readonly canEdit: boolean;
  /** Sections a colleague saved after the page read them (a submit's 409 sectionsChanged), marked. */
  readonly changed?: readonly HotelFormSectionKey[] | undefined;
  /** Sections with changes not saved yet (the layout's held sections, HF-06), marked as the overview does. */
  readonly pending?: HeldStatuses | undefined;
}

/**
 * The hotel's answers read back (D-190 §5): the seven sections in the form's order, one under another,
 * each with its status and, on HF-06, a Change link to its page; only what was answered, a contact, room or
 * venue under its own heading. Sections a colleague changed while the person reviewed are marked, and so are sections with
 * changes the person made and has not saved yet (review fix F2). Each section's kept files follow its
 * answers (D-197): documents by name, photos counted.
 *
 *   <AnswersSummary draft={draft} canEdit changed={["rooms"]} pending={{ venues: "waiting" }} />
 */
export function AnswersSummary({
  draft: { sections, files },
  canEdit,
  changed = [],
  pending = {},
}: AnswersSummaryProps) {
  return (
    <section aria-labelledby={ANSWERS_HEADING_ID} className={partStyles}>
      {/* Focus comes here once the review takes a colleague's answers in (fix C1). */}
      <h2 id={ANSWERS_HEADING_ID} tabIndex={-1} className={cn(partHeadingStyles, "outline-none")}>
        {COPY.heading}
      </h2>
      <div className="flex min-w-0 flex-col gap-9">
        {HOTEL_FORM_SECTION_KEYS.map((key) => (
          <SectionAnswers
            key={key}
            sectionKey={key}
            sections={sections}
            files={files}
            canEdit={canEdit}
            isChanged={changed.includes(key)}
            pending={pending[key]}
          />
        ))}
      </div>
    </section>
  );
}
