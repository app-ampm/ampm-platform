import type { HotelFormDraftSections, HotelFormSectionKey } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { FocusNotice, WaitLeft } from "../focus-notice";
import { FormButton } from "../form-parts";
import { HOTEL_FORM_COPY } from "../hotel-form-copy";
import { timeOfDay } from "../hotel-form-time";
import { NoticeBox } from "../notice-box";
import { SectionLinks } from "../section-links";
import { SECTION_TITLES } from "../sections-copy";
import { REVIEW_COPY as COPY } from "./review-copy";
import { MissingItemLinks } from "./missing-item-links";
import type { ColleagueSave } from "./review.form";
import type { ShownNotice } from "./use-review-submit";

/*
 * HF-06's notices (D-190 §5): a colleague's recent save, a colleague's change while the page was open, and
 * the notice beside Submit that says why it did not go through, with the way on: the sections to see to, a
 * reload or a wait. What is still needed has a panel of its own (missing-panel.tsx).
 */

/** The notice beside Submit: it takes focus each time it is shown. */
export const SUBMIT_NOTICE_ID = "hf-submit-notice";

const HEADING_STYLES = cn(textStyles({ variant: "subheading", tone: "primary" }), "text-lg");

/** One save in words, a colleague who withdrew their consent unnamed. */
function saveLine({ section, editedBy, editedAt }: ColleagueSave): string {
  const title = SECTION_TITLES[section].title;
  const time = timeOfDay(editedAt);
  return editedBy === null
    ? COPY.colleagues.unnamed(title, time)
    : COPY.colleagues.named(editedBy, title, time);
}

/**
 * Before submitting (D-190 §5): a colleague (anyone but the person) saved some sections in the last five
 * minutes, so the person checks them first. Nothing when no one did.
 *
 *   <ColleagueWarning saves={colleagueSavesOf(draft, Date.now())} />
 */
export function ColleagueWarning({ saves }: { readonly saves: readonly ColleagueSave[] }) {
  if (saves.length === 0) return null;
  return (
    <section aria-labelledby="hf-colleagues-heading">
      <NoticeBox look="needs">
        <h2 id="hf-colleagues-heading" className={HEADING_STYLES}>
          {COPY.colleagues.heading}
        </h2>
        <ul className="flex flex-col gap-1">
          {saves.map((save) => (
            <li key={save.section} className={textStyles({ tone: "primary" })}>
              {saveLine(save)}
            </li>
          ))}
        </ul>
        <p className={textStyles({ tone: "primary" })}>{COPY.colleagues.body}</p>
      </NoticeBox>
    </section>
  );
}

/**
 * A colleague changed sections while the page was open (D-190 §5, review fix C1): announced in a polite
 * live region (always present, so a change is heard), and shown above the answers with "Show the latest
 * answers", which takes them in. Nothing visible while nothing changed.
 *
 *   <ChangedNotice changed={changed} onShowLatest={showLatest} />
 */
export function ChangedNotice({
  changed,
  onShowLatest,
}: {
  readonly changed: readonly HotelFormSectionKey[];
  readonly onShowLatest: () => void;
}) {
  const sections = COPY.changed.sections(changed.map((key) => SECTION_TITLES[key].title));
  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {changed.length > 0 ? COPY.changed.announce(sections) : ""}
      </p>
      {changed.length > 0 ? (
        <section aria-labelledby="hf-changed-heading">
          <NoticeBox look="needs">
            <h2 id="hf-changed-heading" className={HEADING_STYLES}>
              {COPY.changed.heading}
            </h2>
            <p className={textStyles({ tone: "primary" })}>{COPY.changed.body}</p>
            <FormButton variant="secondary" onClick={onShowLatest}>
              {COPY.changed.showLatest}
            </FormButton>
          </NoticeBox>
        </section>
      ) : null}
    </>
  );
}

/** What a notice offers beyond its message: the sections or items to see to, a reload, a wait. */
function NoticeWayOn({
  notice,
  sections,
}: {
  readonly notice: ShownNotice;
  readonly sections: HotelFormDraftSections;
}) {
  switch (notice.kind) {
    case "sections_changed":
    case "pending":
      return <SectionLinks sections={notice.sections} />;
    case "incomplete":
      return <MissingItemLinks items={notice.items} sections={sections} />;
    case "reload":
      return (
        <FormButton variant="secondary" onClick={() => window.location.reload()}>
          {HOTEL_FORM_COPY.errors.reload}
        </FormButton>
      );
    case "wait":
      return <WaitLeft retryAt={notice.retryAt} words={COPY.waitLeft} />;
    default:
      return null;
  }
}

/**
 * Why Submit did not go through, beside it, inside a gold line: the message (announced as it appears), then the
 * way on. It takes focus each time it is shown, a repeat included, so a keyboard and a screen reader are
 * where the answer is.
 *
 *   {submit.notice ? <SubmitNotice notice={submit.notice} sections={draft.sections} /> : null}
 */
export function SubmitNotice({
  notice,
  sections,
}: {
  readonly notice: ShownNotice;
  readonly sections: HotelFormDraftSections;
}) {
  return (
    <FocusNotice id={SUBMIT_NOTICE_ID} shown={notice.shown} message={notice.message}>
      <NoticeWayOn notice={notice} sections={sections} />
    </FocusNotice>
  );
}
