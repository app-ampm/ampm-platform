import {
  RSVP_TRAVEL_ERRORS,
  type RsvpStay,
  type TravelDirection,
  type TravelMode,
} from "@ampm/core";

/* The words of the journey and the room (GR-05) in English, a part of the guest pages' catalogue (`rsvp-copy.en.ts`). */

/** A journey to be said in a line; its time is the ticket's own, "13:05". */
export interface SaidJourney {
  readonly mode: TravelMode;
  readonly number: string | null;
  readonly day: string;
  readonly time: string | null;
}

const at = (time: string | null): string => (time === null ? "" : `, ${time}`);
const what = ({ mode, number }: SaidJourney): string => {
  if (mode === "road") return "By road";
  if (mode === "train") return number === null ? "Train" : `Train ${number}`;
  return number ?? "Flight";
};

const COUNTS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

export const TRAVEL_EN = {
  travel: {
    title: "How are you getting there?",
    titleRoom: "Where will you stay?",
    later: "Not sure yet? Leave it open, and tell us later with the same link.",
    ways: {
      arrival: "The way there",
      departure: "The way home",
    } satisfies Record<TravelDirection, string>,
    modes: {
      flight: "Flight",
      train: "Train",
      road: "By road",
    } satisfies Record<TravelMode, string>,
    clear: "We don’t know yet",
    number: { flight: "Flight number", train: "Train number" },
    ifKnown: "if you have it",
    day: {
      arrival: "Day you arrive",
      departure: "Day you leave",
    } satisfies Record<TravelDirection, string>,
    time: {
      arrival: { flight: "Time it lands", train: "Time it arrives", road: "About what time" },
      departure: { flight: "Time it takes off", train: "Time it leaves", road: "About what time" },
    } satisfies Record<TravelDirection, Record<TravelMode, string>>,
    /** A car of the wedding's, to ask for and as it was asked for. */
    car: {
      arrival: { flight: "Pick us up at the airport", train: "Pick us up at the station" },
      departure: { flight: "Take us to the airport", train: "Take us to the station" },
    },
    line: {
      arrival: (said: SaidJourney) =>
        `${what(said)}, ${{ flight: "lands", train: "arrives", road: "arriving" }[said.mode]} ${said.day}${at(said.time)}`,
      departure: (said: SaidJourney) =>
        `${what(said)}, ${said.mode === "road" ? "leaving" : "leaves"} ${said.day}${at(said.time)}`,
    } satisfies Record<TravelDirection, (said: SaidJourney) => string>,
    dayMissing: "Choose the day",
    /** In an empty box, where the browser leaves it blank. */
    chooseDay: "Choose a day",
    chooseTime: "Choose a time",
    dayFar: RSVP_TRAVEL_ERRORS.day,
    leavesFirst: RSVP_TRAVEL_ERRORS.leavesFirst,
    nothing: RSVP_TRAVEL_ERRORS.nothing,
    known: "The RSVP team has this.",
    change: "Ask them to change it",
    apart: "Somebody travels apart?",
    tellTeam: "Tell the RSVP team",
    next: "Next, check it all",
    send: "Send to the RSVP team",
    sending: "Sending…",
  },
  rooms: {
    question: "Do you need a room?",
    answers: { yes: "Yes", no: "No" } satisfies Record<RsvpStay["needsRoom"], string>,
    wishes: "Who shares, or anything you’d like",
    wishesHelp: "A room on the ground floor, say. The RSVP team does what it can.",
    kept: (count: number) =>
      count === 1 ? "A room is kept for you" : `${COUNTS[count] ?? count} rooms are kept for you`,
    changeWho: "Change who shares",
    said: {
      yes: "You need a room",
      no: "You don’t need a room",
    } satisfies Record<RsvpStay["needsRoom"], string>,
    soon: "Once a room is kept for you, you’ll see it here.",
  },
};
