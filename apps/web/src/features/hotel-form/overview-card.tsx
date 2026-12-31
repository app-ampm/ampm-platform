import type { ReactNode } from "react";

import {
  HOTEL_FORM_SECTION_KEYS,
  hotelFormStateOf,
  type HotelFormDraftRequest,
  type HotelFormDraftView,
  type HotelFormRequestStatus,
} from "@ampm/core";
import { cn, progressFillStyles, progressTrackStyles, textStyles } from "@ampm/ui/styles";

import { formIvoryStyles, partHeadingStyles } from "./form-card.styles";
import { lastSavedLine, lastSavedSection } from "./last-saved";
import { OVERVIEW_COPY as COPY } from "./overview-copy";
import { NextAction, submittedLine } from "./overview-parts";
import { doneSectionsOf } from "./section-status";

/*
 * The one ivory card of HF-04 (AHotelForm): how far the form has got and the way on. When AMPM asked for
 * changes, or has the answers, the card says that first.
 */

const HEADING = cn(partHeadingStyles, "text-pretty text-3xl lg:text-5xl");

interface Banner {
  readonly heading: string;
  readonly body: string;
  /** The note staff sent the request back with, once the draft has said it. */
  readonly note?: string | null | undefined;
}

/**
 * Why the overview reads as it does: AMPM asked for changes, the answers are with AMPM (who submitted
 * them and when, once the draft has said), or the request is complete; nothing while the form is open.
 */
export function bannerOf(
  status: HotelFormRequestStatus,
  request: HotelFormDraftRequest | undefined,
): Banner | null {
  if (status === "changes_requested") {
    const copy = COPY.changesRequested;
    const note = request?.changesRequestedNote ?? null;
    return { heading: copy.heading, body: note ? copy.body : copy.bodyWithoutNote, note };
  }
  const state = hotelFormStateOf(status);
  if (state === "locked") return { heading: COPY.locked.heading, body: submittedLine(request) };
  return state === "status_only" ? COPY.complete : null;
}

/** The note staff sent the request back with, quoted under its own label between two rules. */
function ChangesNote({ note }: { readonly note: string }) {
  return (
    <figure className="flex flex-col gap-1 border-y border-subtle py-4">
      <figcaption className={textStyles({ variant: "label", tone: "body" })}>
        {COPY.changesRequested.noteLabel}
      </figcaption>
      <blockquote
        id="hf-changes-note"
        className={cn(textStyles({ tone: "primary" }), "whitespace-pre-line break-words")}
      >
        {note}
      </blockquote>
    </figure>
  );
}

/** The sections done as one bar, for sight only: the words over it say how many. */
function ProgressBar({ done }: { readonly done: number }) {
  return (
    <div aria-hidden className={progressTrackStyles({ size: "lg" })}>
      <div
        className={progressFillStyles()}
        style={{ width: `${(100 * done) / HOTEL_FORM_SECTION_KEYS.length}%` }}
      />
    </div>
  );
}

export interface OverviewCardProps {
  readonly status: HotelFormRequestStatus;
  /** Nothing before it is read: the card then only says how the form works, and the way on. */
  readonly draft: HotelFormDraftView | undefined;
}

/** How many sections are done, the bar, and who saved last. */
function Progress({
  draft,
  isHeading,
}: {
  readonly draft: HotelFormDraftView;
  /** The card's own heading while it has nothing else to say first. */
  readonly isHeading: boolean;
}) {
  const done = doneSectionsOf(draft.sections);
  const words = COPY.sections.progress(done, HOTEL_FORM_SECTION_KEYS.length);
  const latest = lastSavedSection(draft.sections);
  const saved = latest === null ? null : lastSavedLine(latest);
  return (
    <div className={cn("flex flex-col", isHeading ? "gap-4" : "gap-2.5")}>
      {isHeading ? (
        <h2 id="hf-progress" className={HEADING}>
          {words}
        </h2>
      ) : (
        <p className={textStyles({ variant: "subheading", tone: "primary" })}>{words}</p>
      )}
      <ProgressBar done={done} />
      {saved ? <p className={textStyles({ variant: "bodySmall", tone: "body" })}>{saved}</p> : null}
    </div>
  );
}

/** The card as the region its heading names; plain while it has none yet. */
function Ivory({
  headingId,
  children,
}: {
  readonly headingId: string | undefined;
  readonly children: ReactNode;
}) {
  const styles = cn(formIvoryStyles, "gap-4.5 md:gap-5");
  if (headingId === undefined) return <div className={styles}>{children}</div>;
  return (
    <section aria-labelledby={headingId} className={styles}>
      {children}
    </section>
  );
}

/**
 * The ivory card at the head of HF-04: what AMPM asks or says of the request, how many sections are done
 * with the bar and the last save, how the form is filled in together, and the one way on.
 *
 *   <OverviewCard status={request.status} draft={flow.draft.data} />
 */
export function OverviewCard({ status, draft }: OverviewCardProps) {
  const banner = bannerOf(status, draft?.request);
  const headingId = banner ? "hf-banner" : draft ? "hf-progress" : undefined;
  return (
    <Ivory headingId={headingId}>
      {banner ? (
        <>
          <h2 id="hf-banner" className={HEADING}>
            {banner.heading}
          </h2>
          <p className={textStyles({ tone: "primary" })}>{banner.body}</p>
          {banner.note ? <ChangesNote note={banner.note} /> : null}
        </>
      ) : null}
      {draft ? <Progress draft={draft} isHeading={banner === null} /> : null}
      {hotelFormStateOf(status) === "ready" ? (
        <p className={textStyles({ tone: "body" })}>{COPY.together}</p>
      ) : null}
      <NextAction status={status} sections={draft?.sections} />
    </Ivory>
  );
}
