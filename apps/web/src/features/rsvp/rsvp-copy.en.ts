import {
  RSVP_FOOD_REFUSAL,
  spokenTime,
  type DietaryPreference,
  type GuestAgeBand,
  type GuestAnswerBy,
  type GuestLinkSide,
  type RsvpLinkState,
} from "@ampm/core";

import type { TravelAsked } from "./travel";
import { IDENTITY_EN } from "./identity-copy.en";
import { TRAVEL_EN } from "./travel-copy.en";

/*
 * Every word of the guest pages (GR-01 to GR-09) in English. The catalogue of any other language has its shape, so a
 * word added here and not there stops the build (AC-16.4). The pages read theirs with `useRsvpCopy`.
 */

const NUMBERS = ["", "One", "Both", "All three", "All four", "All five", "All six"];

const COUNTS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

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

const FOODS: Readonly<Record<DietaryPreference, string>> = {
  veg: "Veg",
  non_veg: "Non-veg",
  jain: "Jain",
  eggetarian: "Eggetarian",
  vegan: "Vegan",
  other: "Other",
};

/** "All four of you are on the list." */
function onTheList(count: number, of: number): string {
  if (of === 1) return "You’re on the list.";
  if (count === 1) return "One of you is on the list.";
  const who = count === of ? (NUMBERS[count] ?? `All ${count}`) : (COUNTS[count] ?? count);
  return `${who} of you are on the list.`;
}

interface Invitation {
  readonly side: GuestLinkSide | null;
  readonly place: string;
  readonly days: string;
}

export const EN = {
  locale: "en-IN",
  /** A time of day as a family says it: "4 pm". */
  time: spokenTime,
  /** What the API refused with, in the page's language: its words are English already. */
  said: (message: string) => message,
  skip: "Skip to content",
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
  code: {
    title: "Enter your code",
    /** Said alike to whoever is on the list and whoever isn't. */
    sent: {
      whatsapp: (phone: string) =>
        `If you’re on the list, a 6-digit code is on its way to ${phone} on WhatsApp.`,
      sms: (phone: string) =>
        `If you’re on the list, a 6-digit code is on its way to ${phone} by text message.`,
    },
    emailToo: "It goes to your email as well, if the family gave us one.",
    emailOnly:
      "If you’re on the list and the family gave us your email, a 6-digit code is on its way there.",
    field: "6-digit code",
    help: "It works for five minutes.",
    open: "Open my invitation",
    opening: "Checking…",
    none: "I didn’t get a code",
    telling: "One moment…",
    again: "Get a new code, or change my number",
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
    nextCheck: "Next",
  },
  bring: {
    left: (count: number) =>
      count === 1 ? "You can bring one more person." : `You can bring ${count} more people.`,
    full: "Your invitation has no more room. Call the RSVP team to ask for more.",
    open: "Add somebody",
    name: "Their name",
    nameMissing: "Enter their name",
    age: "Age",
    add: "Add them",
    cancel: "Cancel",
    remove: "Remove",
    removeOf: (name: string) => `Remove ${name}`,
  },
  meals: {
    title: "What does everyone eat?",
    missing: RSVP_FOOD_REFUSAL,
    eats: (name: string) => `What ${name} eats`,
    foods: FOODS,
    addNeeds: "Add an allergy or need",
    needsOf: (name: string) => `for ${name}`,
    allergies: "Allergies, or food to avoid",
    allergiesHelp: "What you’ve told us before, we still have.",
    help: "Anything else that helps",
    helpHelp: "A wheelchair, say, or a seat near the front.",
    private: "The family never sees allergies or needs.",
    next: "Next, check",
    nextTravel: "Next, how you travel",
    nextRoom: "Next, your room",
  },
  ...TRAVEL_EN,
  ...IDENTITY_EN,
  check: {
    title: "Is this right?",
    notComing: "Not coming",
    notTo: (functions: string) => `Not coming to ${functions}`,
    allergies: (text: string) => `Allergies: ${text}`,
    help: (text: string) => `Needs: ${text}`,
    coming: "Who’s coming to what",
    meals: "What everyone eats",
    /** Nothing said yet of what the wedding asks. */
    travelLater: {
      both: "How you travel, or your room",
      travel: "How you travel",
      rooms: "If you need a room",
    } satisfies Record<TravelAsked, string>,
    edit: "Edit",
    whatsapp: "Send us news of this wedding on WhatsApp, to the number the family gave us",
    once: "Once sent, only the RSVP team can change it.",
    send: "Send our reply",
    sending: "Sending…",
    openAgain: "Open the page again",
    question: "Something to ask first?",
    ask: "Ask the RSVP team",
  },
  done: {
    title: (city: string | null) => (city ? `See you in ${city}` : "See you at the wedding"),
    nobodyTitle: "Thank you for telling us",
    nobody: "The RSVP team has your reply.",
    onTheList,
    notSent: "Your household’s reply was sent before, so what you changed here wasn’t.",
    calendar: "Add to my calendar",
    pdf: "Programme as PDF",
    opening: "One moment…",
    reply: "Your reply",
    travel: {
      both: "Your journey and room",
      travel: "Your journey",
      rooms: "Your room",
    } satisfies Record<TravelAsked, string>,
    tellTravel: "Tell us how you travel",
    tellRoom: "Tell us if you need a room",
    changed: "Something changed?",
    correct: "Ask for a correction",
  },
  ask: {
    title: "Ask the RSVP team",
    lead: "They’ll answer the way you choose.",
    changedTitle: "What’s changed?",
    changedLead: "Tell the RSVP team and they’ll update your reply.",
    message: "Your message",
    messageMissing: "Write your message",
    answerBy: "How should we reply?",
    ways: {
      whatsapp: "WhatsApp",
      call: "Call",
      email: "Email",
    } satisfies Record<GuestAnswerBy, string>,
    send: "Send to the RSVP team",
    sending: "Sending…",
    sentTitle: "The RSVP team has your message",
    sent: {
      whatsapp: "They’ll answer on WhatsApp, on the number the family gave us.",
      call: "They’ll call the number the family gave us.",
      email: "They’ll answer to the email address the family gave us.",
    } satisfies Record<GuestAnswerBy, string>,
    back: "Back to your reply",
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
  broken: {
    metaTitle: "Something went wrong",
    title: "Something went wrong on our side",
    body: "Your answers are still on this phone or computer. Please try again.",
    retry: "Try again",
    home: "Back to your invitation",
  },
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
