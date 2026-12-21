/*
 * The words of HF-06, Review and submit (D-190 §5; plan §4.4 and §8), in one place until the public site's
 * i18n arrives. 7.4's and 7.5's own words are core's (HOTEL_FORM_ACCURACY_DECLARATION and
 * HOTEL_FORM_DISPLAY_AUTHORISATION, a draft for counsel, HF-G2), and the API's refusals are shown as the
 * API words them (HOTEL_FORM_ERRORS). Nothing here names a hotel.
 */

export const REVIEW_COPY = {
  title: "Check it, then send",
  lead: "Read each section’s answers. Change what isn’t right, then come back here to send the form to AMPM.",
  loading: "Loading your answers…",
  failed: "We couldn’t load your answers.",
  /** Sections a colleague saved while the page was open, kept as the page showed them (fix C1). */
  changed: {
    heading: "A colleague changed some answers while you were checking them",
    announce: (sections: string) =>
      `A colleague changed ${sections} while you were checking. Show the latest answers before you send the form.`,
    body: "The sections marked below still show the answers this page opened with. Show the latest answers to see what changed: your choices under Before you send it are kept.",
    showLatest: "Show the latest answers",
    /** "Rooms", "Rooms and Venues", "Rooms, Venues and Booking terms". */
    sections: (titles: readonly string[]) =>
      titles.length < 2
        ? titles.join("")
        : `${titles.slice(0, -1).join(", ")} and ${titles.at(-1)}`,
  },
  colleagues: {
    heading: "A colleague saved some answers a moment ago",
    named: (name: string, section: string, time: string) => `${name} saved ${section} at ${time}.`,
    /** A colleague who withdrew their consent is never named. */
    unnamed: (section: string, time: string) => `A colleague saved ${section} at ${time}.`,
    body: "Check their answers below before you send the form: sending it confirms every answer.",
  },
  missing: {
    heading: (count: number) =>
      count === 1 ? "One thing is missing" : `${count} things are missing`,
    none: "Everything we need is filled in",
    fill: "Fill it in",
    where: (section: string, place: string | null) =>
      place === null ? section : `${section}, ${place}`,
    item: (where: string, message: string) => `${where}: ${message}`,
    layout: (venue: string, layout: string) => `${venue}, ${layout}`,
  },
  incomplete: {
    heading: "Sections not finished",
    body: "You can send the form without these, but AMPM’s planners may ask you for the rest later.",
  },
  declarations: {
    heading: "Before you send it",
  },
  botCheck: {
    checking: "Running a quick security check before you send the form…",
    passed: "Security check passed. You can send the form.",
    failed: "The security check did not finish. Check your connection, then try again.",
    unsupported: "This browser cannot run our security check. Please try another browser.",
    retry: "Try the check again",
  },
  submit: "Send to AMPM",
  submitting: "Sending…",
  afterwards: "You can still ask us to change something afterwards.",
  change: "Change",
  waitingForCheck: "The security check hasn’t finished yet. Wait a moment for it, then send again.",
  /** Submit pressed while sections still had changes not saved: they are saved first (review fix F2). */
  pending:
    "Some of your changes aren’t saved yet, so nothing was sent. We’re saving them now: send again once they’re saved. A section below that still says its changes aren’t saved shows why when you open it.",
  newCode:
    "Enter a new code above, then send again. Your choices here are kept if you sign in as yourself; for anyone else they start afresh.",
  waitLeft: (time: string) => `You can send again in ${time}.`,
  back: "Back to the overview",
} as const;
