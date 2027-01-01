import { REFRESH_NO_LONGER_OFFERED, SECTION_TITLES } from "@ampm/core";

/*
 * The words around HF-05's sections (D-190 §5; plan §4.4 and §8): its status, the save line, a colleague's
 * save, a locked request, the refresh questions and the way between sections. Each section's title and
 * lead, and the questions themselves, now live in @ampm/core, shared with the staff review (plan §4.6). In
 * one place until the public site's i18n arrives.
 */

// The section titles are shared with the staff review; re-exported so this module's importers keep their path.
export { SECTION_TITLES };

export const SECTIONS_COPY = {
  place: (number: number, of: number) => `Section ${number} of ${of}`,
  loading: "Loading this section…",
  failed: "We couldn’t load this section.",
  status: {
    not_started: "Not started",
    in_progress: "Started",
    complete: "Done",
    no_changes: "No changes",
  },
  requiredToSubmit: "Needed before you send the form",
  refresh: {
    lead: "Fill in only what changed; blanks leave our records unchanged.",
    noChanges: "No changes since last time",
    noChangesOn:
      "Marked as no changes since last time. Untick it to fill in what changed, and AMPM reads your answers instead.",
    noLongerOffered: REFRESH_NO_LONGER_OFFERED,
    noLongerOfferedHelp: "For example a restaurant that closed, or a hall with a new name.",
  },
  /** Beside the venues: their plans, drawn as a family's hotel page draws them. */
  plans: {
    heading: "How families will see it",
    caption: "Drawn from your measurements. A dashed line is open to the air.",
  },
  save: {
    idle: "Your answers save as you type.",
    saving: "Saving…",
    saved: "Saved",
    notSaved: "Not saved.",
    held: "Not saved yet",
    retry: "Retry",
    retryIn: (time: string) => `Trying again in ${time}.`,
    fixMarked: "Saved, except the answers marked on this page. Correct them and they save too.",
    session: "Not saved. Enter a new code above to carry on. Your answers stay on this page.",
  },
  conflict: {
    heading: (time: string, day: string) => `A colleague saved this section at ${time} on ${day}`,
    body: (name: string) =>
      `${name} saved it after you opened it. Keep mine saves what is on this page over their answers; Take theirs replaces what is on this page with their answers.`,
    /** A colleague who withdrew their consent is never named. */
    bodyUnnamed:
      "A colleague saved it after you opened it. Keep mine saves what is on this page over their answers; Take theirs replaces what is on this page with their answers.",
    keepMine: "Keep mine",
    takeTheirs: "Take theirs",
  },
  /** A section whose saved answers no longer read under the form's current questions (D-190, fix D3). */
  unreadable: {
    heading: "Please fill in this section again",
    body: "Its answers were saved before we changed this section’s questions, so they can’t be shown. What you enter now replaces them.",
  },
  locked: {
    heading: "This form was sent",
    refused: (name: string, moment: string) =>
      `${name} sent the form ${moment}, so your last changes here were not saved. They stay on this page until you sign out: select and copy them, then send them to AMPM as a correction from where your request stands.`,
    refusedPlain:
      "The form was sent, so your last changes here were not saved. They stay on this page until you sign out: select and copy them, then send them to AMPM as a correction from where your request stands.",
    status: "See where your request stands",
  },
  nav: {
    label: "Before and after this section",
    all: "All sections",
    back: "Back to the overview",
    next: (title: string) => `Next: ${title}`,
    review: "Check and send",
  },
} as const;
