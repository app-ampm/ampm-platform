import {
  capitalised,
  countWord,
  figureText,
  type HotelDetailView,
  type HotelEnquiryClientView,
  type HotelRoomClientView,
  type HotelVenueClientView,
} from "@ampm/core";

/*
 * What a family asks first of a hotel (AHotel's "Will 260 of you fit?"), answered from what the API sent: dinner, the
 * night, and their dates. No fetching, no rules.
 */

export interface HotelAnswer {
  readonly key: "dinner" | "sleep" | "dates";
  /** Settled with a tick, something to plan for, or not known yet. */
  readonly state: "yes" | "partly" | "open";
  readonly title: string;
  readonly text: string | null;
}

/** The venues that gave this number, the largest first. */
function byCount(
  venues: readonly HotelVenueClientView[],
  countOf: (venue: HotelVenueClientView) => number | null,
): { readonly name: string; readonly count: number }[] {
  return venues
    .flatMap((venue) => {
      const count = countOf(venue);
      return count === null ? [] : [{ name: venue.name, count }];
    })
    .sort((a, b) => b.count - a.count);
}

const seated = (venues: readonly HotelVenueClientView[]) =>
  byCount(venues, (venue) => venue.capacityBanquet);
const standing = (venues: readonly HotelVenueClientView[]) =>
  byCount(venues, (venue) => venue.capacityReception);

/** "Darbar Hall seats 420 and Lakeside Lawn 350." for the largest two of them. */
function largestTwo(venues: readonly { name: string; count: number }[], verb: string): string {
  const [first, second] = venues;
  if (!first) return "";
  const other = second ? ` and ${second.name} ${figureText(second.count)}` : "";
  return `${first.name} ${verb} ${figureText(first.count)}${other}.`;
}

const inVenues = (count: number) => `${countWord(count)} venue${count === 1 ? "" : "s"}`;

/** Everyone at dinner: where they all sit, where they only all stand, or that they do neither. */
function dinnerFor(venues: readonly HotelVenueClientView[], guests: number): HotelAnswer | null {
  const [sits, stands] = [seated(venues), standing(venues)];
  const seatsAll = sits.filter(({ count }) => count >= guests);
  const standsOnly = stands.filter(
    ({ name, count }) => count >= guests && !seatsAll.some((venue) => venue.name === name),
  );
  if (seatsAll.length > 0) {
    const also = standsOnly[0]
      ? ` ${standsOnly[0].name} holds all ${figureText(guests)} standing.`
      : "";
    return {
      key: "dinner",
      state: "yes",
      title: `Everyone fits for dinner in ${inVenues(seatsAll.length)}`,
      text: `${largestTwo(seatsAll, "seats")}${also}`,
    };
  }
  if (standsOnly.length > 0)
    return {
      key: "dinner",
      state: "partly",
      title: sits.length > 0 ? "Everyone fits standing, not seated" : "Everyone fits standing",
      text: [
        largestTwo(standsOnly, "holds"),
        sits[0] ? `The most it seats is ${figureText(sits[0].count)}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    };
  const largest = sits[0] ?? stands[0];
  if (!largest) return null;
  return {
    key: "dinner",
    state: "partly",
    title: `Too small for all ${figureText(guests)}`,
    text: sits[0]
      ? `The largest venue, ${sits[0].name}, seats ${figureText(sits[0].count)}.`
      : `The largest venue, ${largest.name}, holds ${figureText(largest.count)} standing.`,
  };
}

/** While nobody has said how many are coming: how many the hotel takes. */
function dinnerForAny(venues: readonly HotelVenueClientView[]): HotelAnswer | null {
  const [sits, stands] = [seated(venues)[0], standing(venues)[0]];
  if (!sits && !stands) return null;
  return {
    key: "dinner",
    state: "open",
    title: sits
      ? `Seats up to ${figureText(sits.count)} for dinner`
      : `Holds up to ${figureText(stands?.count ?? 0)} standing`,
    text: [
      sits ? `${sits.name} seats the most.` : "",
      stands ? `${stands.name} holds ${figureText(stands.count)} standing.` : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export interface RoomTotals {
  /** Every room the hotel has: of its categories when each gave its number, else the hotel's own figure. */
  readonly rooms: number | null;
  /** How many can sleep in them; null unless every category gave its rooms and how many each sleeps. */
  readonly sleeps: number | null;
}

const total = (numbers: readonly (number | null)[]): number | null =>
  numbers.length === 0 || numbers.includes(null)
    ? null
    : numbers.reduce<number>((sum, number) => sum + (number ?? 0), 0);

/** How many a category sleeps in all; null when the hotel has not said. */
export const sleepsInAll = ({ roomCount, maxOccupancy }: HotelRoomClientView): number | null =>
  roomCount === null || maxOccupancy === null ? null : roomCount * maxOccupancy;

export function roomTotals(hotel: Pick<HotelDetailView, "rooms" | "totalRooms">): RoomTotals {
  return {
    rooms: total(hotel.rooms.map((room) => room.roomCount)) ?? hotel.totalRooms,
    sleeps: total(hotel.rooms.map(sleepsInAll)),
  };
}

const roomsText = (rooms: number) => `${figureText(rooms)} room${rooms === 1 ? "" : "s"}`;

/** The night: whether everyone has a bed, and how many need one elsewhere. */
function sleepFor(hotel: HotelDetailView, guests: number | null): HotelAnswer | null {
  const { rooms, sleeps } = roomTotals(hotel);
  if (rooms === null) return null;
  if (sleeps === null)
    return {
      key: "sleep",
      state: "open",
      title: capitalised(roomsText(rooms)),
      text: "The hotel hasn’t said how many they sleep.",
    };
  const count = figureText(sleeps);
  if (guests === null)
    return {
      key: "sleep",
      state: "open",
      title: `About ${count} can sleep here`,
      text: `In ${roomsText(rooms)}.`,
    };
  if (sleeps >= guests)
    return {
      key: "sleep",
      state: "yes",
      title: "Everyone can sleep here",
      text: `The ${roomsText(rooms)} sleep ${count}.`,
    };
  const over = figureText(guests - sleeps);
  return {
    key: "sleep",
    state: "partly",
    title: `About ${count} can sleep here`,
    text: `The ${roomsText(rooms)} sleep ${count}, so plan for ${over} guests at a hotel nearby.`,
  };
}

/** Where their dates stand with this hotel: nobody asked, it was asked, it is free, it is theirs, or that is over. */
export type DatesStand = "open" | "asked" | "free" | "booked" | "closed";

export interface DatesAsked {
  /** "19 to 21 November 2027", when the client has told AMPM. */
  readonly dates: string | null;
  readonly stand: DatesStand;
  /** What came of asking, in a sentence ("We asked on 2 Dec."); null while nobody has. */
  readonly line: string | null;
  /** The enquiry that says it, while it runs or once it is theirs: what the page's main button opens instead of asking again. */
  readonly enquiryId: string | null;
}

/** What a demo reads of the dates: it asks no hotel, AMPM talks to them instead (DM-01). */
export const DEMO_DATES: DatesAsked = {
  dates: null,
  stand: "open",
  line: "The demo asks no hotel. With a plan, we ask about your dates for you.",
  enquiryId: null,
};

export const DATES_TITLE: Readonly<Record<DatesStand, string>> = {
  open: "Your dates aren’t checked yet",
  asked: "You asked about your dates",
  free: "Your dates are free",
  booked: "This is your hotel",
  closed: "Your enquiry is closed",
};

const STANDS: Readonly<Record<HotelEnquiryClientView["status"], DatesStand>> = {
  draft: "open",
  submitted: "asked",
  awaiting_hotel: "asked",
  response_received: "free",
  negotiating: "free",
  visit_scheduled: "free",
  proposal_received: "free",
  client_decision: "free",
  confirmed: "booked",
  closed: "closed",
};

/** From their latest enquiry to this hotel, and the sentence their home says of it. */
export function datesAsked(
  dates: string | null,
  enquiry: HotelEnquiryClientView | undefined,
  line: string,
): DatesAsked {
  if (!enquiry) return { dates, stand: "open", line: null, enquiryId: null };
  const stand = STANDS[enquiry.status];
  return {
    dates,
    stand,
    // The title says that already.
    line: line.replace(/^They have your dates\. ?/u, ""),
    enquiryId: stand === "open" || stand === "closed" ? null : enquiry.id,
  };
}

function datesAnswer({ dates, stand, line }: DatesAsked): HotelAnswer {
  const isYes = stand === "free" || stand === "booked";
  return {
    key: "dates",
    state: isYes ? "yes" : "open",
    title: DATES_TITLE[stand],
    text: line ?? `Ask us about ${dates ?? "your dates"}. We speak to the hotel for you.`,
  };
}

/**
 * The three answers in the order they are asked; each is left out where the hotel has told AMPM nothing to say. `dates` is
 * null for whoever may not ask a hotel anything.
 */
export function hotelAnswers(
  hotel: HotelDetailView,
  guests: number | null,
  dates: DatesAsked | null,
): HotelAnswer[] {
  const dinner = guests === null ? dinnerForAny(hotel.venues) : dinnerFor(hotel.venues, guests);
  return [dinner, sleepFor(hotel, guests), dates && datesAnswer(dates)].filter(
    (answer): answer is HotelAnswer => answer !== null,
  );
}

/** "Will 260 of you fit?" */
export const fitQuestion = (guests: number | null): string =>
  guests === null ? "Will you all fit?" : `Will ${figureText(guests)} of you fit?`;
