/*
 * The words of HF-04, the overview (D-190 §5; plan §4.4 and §8), in one place until the public site's i18n
 * arrives. Nothing here names a hotel: the page shows only AMPM's label and note, the request's status,
 * and the names and designations of the people helping. The sections' own words are in sections-copy.ts.
 */

export const OVERVIEW_COPY = {
  loading: "Loading your request…",
  quickStart: {
    heading: "Quick start",
    body: "Have a fact sheet to hand? Start with the fact sheet section: send your fact sheet, floor plans and photos of the property there. Menus go in the food and beverage section, and each room's and venue's photos beside it.",
    link: "Go to the fact sheet section",
  },
  sections: {
    heading: "Your form",
    progress: (done: number, all: number) => `${done} of ${all} sections complete`,
    lastSaved: (name: string, moment: string) => `Last saved by ${name} ${moment}`,
    /** The person's own last save, told by the API by person, never by matching names. */
    lastSavedByYou: (moment: string) => `Last saved by you ${moment}`,
    /** A colleague who withdrew their consent is never named. */
    lastSavedUnnamed: (moment: string) => `Last saved by a colleague ${moment}`,
    loading: "Loading your sections…",
    failed: "We couldn't load your sections.",
    /** A section left with changes still to be saved, which save by themselves (review fix E1). */
    waiting: "Changes waiting to be saved",
    /** A section left with changes that did not save and need the person; its page says why. */
    unsaved: "Changes not saved: open the section to see why",
  },
  helpers: {
    heading: "Who is helping",
    you: (name: string) => `${name} (you)`,
    person: (name: string, designation: string) => `${name} · ${designation}`,
    /** A colleague who withdrew their consent: still helping, never named. */
    unnamed: "A colleague",
    onlyYou:
      "Only you so far. Colleagues can help: share this link with them, and each signs in with their own mobile.",
  },
  changesRequested: {
    heading: "AMPM asked for some changes",
    body: "Read AMPM's note, update the sections it mentions, then review and submit the form again.",
    /** HF-07: the note staff sent the request back with, quoted under its own label. */
    noteLabel: "What AMPM asked you to change",
    /** Before the draft has said, or when the request was sent back without a note of its own. */
    bodyWithoutNote: "Update the sections that need it, then review and submit the form again.",
  },
  locked: {
    heading: "Your answers are with AMPM",
    submitted: (name: string, moment: string) =>
      `${name} submitted this form ${moment}. AMPM is reviewing it, so the answers can't be changed here.`,
    submittedPlain:
      "This form was submitted. AMPM is reviewing it, so the answers can't be changed here.",
  },
  complete: {
    heading: "This request is complete",
    body: "AMPM has your hotel's information. You can still see where the request stands.",
  },
  review: "Review and submit",
  status: "See where your request stands",
} as const;
