import type { GuestAgeBand, GuestLinkSide, RsvpLinkState } from "@ampm/core";

/*
 * Every word of the guest pages (GR-01 to GR-09), in one catalogue for each language. English alone until Hindi comes
 * with slice 2f; the pages read theirs with `useRsvpCopy`, so a language is one more catalogue and nothing else.
 */

const NUMBERS = ["", "One", "Both", "All three", "All four", "All five", "All six"];

const SIDES: Readonly<Record<GuestLinkSide, string>> = {
  bride: "The bride’s family",
  groom: "The groom’s family",
};
const ON_SIDES: Readonly<Record<GuestLinkSide, string>> = {
  bride: "on the bride’s side",
  groom: "on the groom’s side",
};
const AGES: Readonly<Record<GuestAgeBand, string>> = {
  adult: "Adult",
  child: "Child",
  infant: "Infant",
};

interface Invitation {
  readonly side: GuestLinkSide | null;
  readonly place: string;
  readonly days: string;
}

const EN = {
  locale: "en-IN",
  metaTitle: "Wedding invitation",
  metaDescription: "Reply to your invitation.",
  greeting: "शुभ विवाह",
  loading: "Opening your invitation…",
  steps: {
    back: "Back",
    count: (step: number, of: number) => `${step} of ${of}`,
    spoken: (step: number, of: number) => `Step ${step} of ${of}`,
  },
  welcome: {
    invites: ({ side, place, days }: Invitation) =>
      `${side ? `${SIDES[side]} invites` : "The families invite"} you to ${place || "the wedding"}, ${days}.`,
    lead: "Tell us who’s coming and what you eat. It takes about three minutes.",
    replyBy: (day: string) => `Please reply by ${day}.`,
    reply: "Reply to the invitation",
    goOn: "Go on with your reply",
    opening: "Opening…",
    private: "Your reply goes to the AMPM team, and the family sees who’s coming.",
    notice: "Privacy notice",
  },
  help: {
    call: "Need help? Call the RSVP team",
    callTeam: "Call the RSVP team",
    orCall: "Or call the RSVP team",
    nobody: "Ask whoever sent you the invitation.",
  },
  who: {
    title: "Who are you?",
    lead: (side: GuestLinkSide | null) =>
      `We’ll look for your invitation${side ? ` ${ON_SIDES[side]}` : ""}.`,
    name: "Your name",
    phone: "Mobile number",
    phoneHelp: "The number the family has for you. For one outside India, start with +.",
    find: "Find my invitation",
    finding: "Looking…",
    notUsLead: "Tell us who you are, and the RSVP team will find your invitation.",
    notUs: "Send to the RSVP team",
  },
  household: {
    title: "Is this you?",
    found: "Found you",
    invited: (count: number) => (count === 1 ? "1 invited" : `${count} invited`),
    yes: "Yes, that’s us",
    confirming: "Opening…",
    notUs: "That’s not us",
  },
  held: {
    title: "We’ll confirm your invitation",
    body: "The RSVP team has your name and number, and will call you.",
    again: "Try another name or number",
  },
  coming: {
    title: "Who’s coming to what?",
    lead: "Tap a function to take someone off it, or put them back.",
    leadTable: "Press an answer to change it.",
    all: (count: number) => (count === 1 ? "Coming" : (NUMBERS[count] ?? `All ${count}`)),
    some: (count: number, of: number) => `${count} of ${of}`,
    none: "Not coming",
    ages: AGES,
    who: "Who",
    table: "Everybody’s answers",
    yes: "Yes",
    no: "No",
    notAsked: "Not invited to this one",
    next: "Next, meals",
  },
  sent: {
    title: "We have your reply",
    body: "Ask the RSVP team if something has to change.",
  },
  meals: {
    title: "Your answers are kept",
    body: "They stay on this device. Call the RSVP team to finish your reply.",
  },
  gone: {
    title: "This link has stopped working",
    body: {
      stopped: "It was replaced. Your reply is safe if you’ve already sent one.",
      expired: "It’s too old. Your reply is safe if you’ve already sent one.",
      over: "The wedding is over, so there’s nothing to reply to any more.",
      unknown: "Open it again from the message it came in. Some of it may be missing.",
    } satisfies Record<Exclude<RsvpLinkState, "open">, string>,
    ask: "Get a new link",
    askLead: "Tell us who you are. The new link goes to the number the family gave us.",
    send: "Ask for a new link",
    sending: "Sending…",
    askedTitle: "We’ve told the RSVP team",
    asked: "They’ll send a new link to the number the family gave us, so it stays private.",
  },
  noLink: {
    title: "Open your invitation",
    body: "Open the link from the message your invitation came in.",
  },
  unreachable: { title: "We couldn’t open your invitation" },
  notFound: {
    title: "That page isn’t here",
    body: "Your answers are still on this device.",
    back: "Back to your invitation",
  },
  errors: {
    network: "You’re offline, or the line is bad. Try again.",
    unexpected: "Something went wrong at our end. Try again.",
    tooMany: "That’s been tried too many times. Wait a little, then try again.",
    retry: "Try again",
    retryIn: (left: string) => `Try again in ${left}`,
  },
  botCheck: {
    checking: "Checking that you’re a person…",
    passed: "Checked. You can go on.",
    failed: "We couldn’t check that you’re a person.",
    unsupported: "This browser can’t run the check. Open your link in another one, or call us.",
    retry: "Check again",
  },
};

export type RsvpCopy = typeof EN;

/** The guest pages' words in the language on screen. */
export const useRsvpCopy = (): RsvpCopy => EN;

/** For what is drawn before a language is known: the page's title, and a link's preview. */
export const RSVP_META = { title: EN.metaTitle, description: EN.metaDescription } as const;
