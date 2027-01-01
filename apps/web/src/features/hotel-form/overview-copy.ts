/*
 * The words of HF-04, the overview (D-190 §5; plan §4.4 and §8), in one place until the public site's i18n
 * arrives. Nothing here names a hotel: the page shows only AMPM's label and note, the request's status,
 * and the names and designations of the people helping. The sections' own words are in sections-copy.ts.
 */

/** A section's title inside a sentence: "Booking terms" → "booking terms". */
const lowerFirst = (title: string): string => title.charAt(0).toLowerCase() + title.slice(1);

export const OVERVIEW_COPY = {
  loading: "Loading your request…",
  /** Under the request's name while the form takes answers; `until` is the link's own line. */
  lead: (day: string) =>
    `AMPM plans destination weddings in India. Tell us about your hotel. You can stop and carry on later, and this link works until ${day}.`,
  /** On the ivory card: how the form is filled in, alone or together. */
  together:
    "Everything saves as you type. Colleagues can open the same link, and each signs in with their own mobile.",
  whoSees: {
    heading: "Who sees this?",
    body: "AMPM’s hotel team checks every answer first. Anyone with this link can see what has been entered, so share it only with your own team.",
  },
  quickStart: {
    heading: "Short on time?",
    body: "Send your fact sheet, floor plans and photos first. Menus go under food and beverage, and each room’s and venue’s photos beside it.",
    link: "Send files first",
  },
  sections: {
    heading: "Your form",
    progress: (done: number, all: number) => `${done} of ${all} sections done`,
    lastSaved: (name: string, moment: string) => `Last saved by ${name} ${moment}`,
    /** The person's own last save, told by the API by person, never by matching names. */
    lastSavedByYou: (moment: string) => `Last saved by you ${moment}`,
    /** A colleague who withdrew their consent is never named. */
    lastSavedUnnamed: (moment: string) => `Last saved by a colleague ${moment}`,
    /** The way on while sections are left: the first one not done, named. */
    carryOn: (title: string) => `Carry on with ${lowerFirst(title)}`,
    startWith: (title: string) => `Start with ${lowerFirst(title)}`,
    /** What each section asks, in a row's few words, until something in it is saved. */
    about: {
      property: "Where it is, and what it offers",
      contact: "Up to three people",
      rooms: "Each kind, and how many",
      venues: "Halls, lawns, terraces and more",
      booking_terms: "Couples never see these",
      food_beverage: "Your kitchens, your menus",
      fact_sheet_media: "Your fact sheet, plans and photos",
    },
    loading: "Loading your sections…",
    failed: "We couldn’t load your sections.",
    /** A section left with changes still to be saved, which save by themselves (review fix E1). */
    waiting: "Changes waiting to be saved",
    /** A section left with changes that did not save and need the person; its page says why. */
    unsaved: "Changes not saved: open the section to see why",
  },
  helpers: {
    heading: "Who’s helping",
    you: (name: string) => `${name}, you`,
    /** A colleague who withdrew their consent: still helping, never named. */
    unnamed: "A colleague",
    onlyYou:
      "Only you so far. Colleagues can help: share this link with them, and each signs in with their own mobile.",
  },
  changesRequested: {
    heading: "AMPM asked for some changes",
    body: "Read AMPM’s note, update the sections it mentions, then check and send the form again.",
    /** HF-07: the note staff sent the request back with, quoted under its own label. */
    noteLabel: "What AMPM asked you to change",
    /** Before the draft has said, or when the request was sent back without a note of its own. */
    bodyWithoutNote: "Update the sections that need it, then check and send the form again.",
  },
  locked: {
    heading: "Your answers are with AMPM",
    submitted: (name: string, moment: string) =>
      `${name} sent this form ${moment}. AMPM is checking it, so the answers can’t be changed here.`,
    submittedPlain:
      "This form was sent. AMPM is checking it, so the answers can’t be changed here.",
  },
  complete: {
    heading: "This request is complete",
    body: "AMPM has your hotel’s information. You can still see where the request stands.",
  },
  review: "Check and send",
  status: "See where your request stands",
} as const;
