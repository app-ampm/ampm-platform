// @vitest-environment jsdom
import {
  RSVP_REPLY_REFUSAL_MESSAGES,
  type RsvpHousehold,
  type RsvpKnownJourney,
  type RsvpOpenAnswer,
} from "@ampm/core";
import { buttonNamed, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EMPTY_DRAFT, withAnswer, withFood, withWay } from "./rsvp-draft";
import {
  answering,
  HOUSEHOLD,
  keptDraft,
  MEHENDI,
  open,
  OPEN,
  refusal,
  ROHAN,
  SANGEET,
  settle,
  signedIn,
  typeInto,
  WEDDING,
} from "./rsvp.test-utils";
import { RsvpTravelPage } from "./travel-page";

/* GR-05, how they travel and whether they need a room, with the reply or after it (AC-11.1, AC-11.2; D-387). */

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let page: Mounted | null = null;
const words = () => page?.host.textContent ?? "";
const pressed = async (name: string) => {
  if (page === null) throw new Error("No page");
  await press(buttonNamed(page.host, name));
  await settle();
};
const field = (selector: string): HTMLInputElement => {
  const found = page?.host.querySelector<HTMLInputElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found;
};
const choose = (name: string, value: string) =>
  press(field(`input[name="${name}"][value="${value}"]`));

afterEach(() => {
  page?.unmount();
  page = null;
  window.sessionStorage.clear();
  router.push.mockClear();
  router.replace.mockClear();
  vi.unstubAllGlobals();
});

const wedding = { ...WEDDING, asksTravel: true, asksRooms: true };
const ASKED: RsvpHousehold = {
  ...HOUSEHOLD,
  wedding,
  travel: { arrival: [], departure: [] },
  rooms: { needsRoom: "unknown", kept: [] },
};
const SENT: RsvpHousehold = {
  ...ASKED,
  sentAt: "2027-01-12T10:00:00.000Z",
  guests: ASKED.guests.map((guest) => ({
    ...guest,
    answers: guest.answers.map((answer) => ({ ...answer, isComing: guest.id === ROHAN })),
  })),
};
const LINK: RsvpOpenAnswer = { ...OPEN, wedding };
const FLIGHT: RsvpKnownJourney = {
  ...{ mode: "flight", number: "6E 2131", date: "2027-04-23", time: "13:05" },
  ...{ needsPickup: true, people: ["Rohan"] },
};
const opened = async (household = ASKED, draft = EMPTY_DRAFT, told: object = household) => {
  signedIn(true, draft);
  const calls = answering({
    "/rsvp/open": LINK,
    "/rsvp/household": household,
    "/rsvp/travel": told,
  });
  page = await open(RsvpTravelPage, "");
  return calls;
};

describe("the journey, before the reply", () => {
  it("may all be left open, and goes on to the check", async () => {
    await opened();
    expect(words()).toContain("How are you getting there?");
    expect(words()).toContain("5 of 7");
    expect(words()).toContain("tell us later with the same link");
    expect(page?.host.querySelector("input[type=date]")).toBeNull();
    await pressed("Next, check it all");
    expect(router.push).toHaveBeenCalledWith("/rsvp/check");
  });

  it("asks what a flight’s ticket says, and only the day of a drive", async () => {
    await opened();
    await choose("rsvp-arrival", "flight");
    expect(words()).toContain("Flight number");
    expect(words()).toContain("Time it lands");
    expect(words()).toContain("Pick us up at the airport");
    await choose("rsvp-arrival", "train");
    expect(words()).toContain("Pick us up at the station");
    await choose("rsvp-arrival", "road");
    expect(words()).toContain("About what time");
    expect(words()).not.toContain("number");
    expect(words()).not.toContain("Pick us up");
    await pressed("We don’t know yet");
    expect(keptDraft().travel.arrival.mode).toBeNull();
    // The button is gone with the fields: the keyboard goes back to the first of the three.
    expect(document.activeElement).toBe(field('input[name="rsvp-arrival"][value="flight"]'));
  });

  it("needs the day once they say how, takes the keyboard to it, and a day that can be", async () => {
    await opened();
    await choose("rsvp-arrival", "flight");
    await pressed("Next, check it all");
    expect(words()).toContain("Choose the day");
    expect(document.activeElement?.id).toBe("rsvp-arrival-date");
    expect(router.push).not.toHaveBeenCalled();
    const day = field("#rsvp-arrival-date");
    expect([day.min, day.max]).toEqual(["2027-03-25", "2027-04-26"]);
    await typeInto(day, "2027-05-24");
    expect(words()).toContain("Choose a day near the wedding");
    await typeInto(day, "2027-04-25");
    expect(words()).not.toContain("Choose a day near the wedding");
    await choose("rsvp-departure", "road");
    await typeInto(field("#rsvp-departure-date"), "2027-04-24");
    await pressed("Next, check it all");
    expect(words()).toContain("This is before the day you arrive");
    await typeInto(field("#rsvp-departure-date"), "2027-04-27");
    await pressed("Next, check it all");
    expect(router.push).toHaveBeenCalledWith("/rsvp/check");
  });

  it("asks for their wishes once they need a room", async () => {
    await opened();
    expect(page?.host.querySelector("#rsvp-wishes")).toBeNull();
    await choose("rsvp-room", "yes");
    await typeInto(field("#rsvp-wishes"), "Savitri needs the ground floor");
    expect(keptDraft().travel).toMatchObject({
      needsRoom: "yes",
      wishes: "Savitri needs the ground floor",
    });
    await pressed("We don’t know yet");
    expect(keptDraft().travel.needsRoom).toBeNull();
  });

  it("shows what AMPM has already, and leaves its change to the RSVP team", async () => {
    await opened({
      ...ASKED,
      travel: { arrival: [FLIGHT], departure: [] },
      rooms: {
        needsRoom: "yes",
        kept: [
          {
            ...{ hotel: "The Lake Pavilion", checkIn: "2027-04-23", checkOut: "2027-04-26" },
            people: ["Rohan", "Meera"],
          },
        ],
      },
    });
    expect(words()).toContain("6E 2131, lands 23 Apr, 13:05Rohan");
    expect(words()).toContain("Pick us up at the airport");
    expect(page?.host.querySelector('input[name="rsvp-arrival"]')).toBeNull();
    expect(page?.host.querySelector('input[name="rsvp-departure"]')).not.toBeNull();
    expect(words()).toContain(
      "A room is kept for youRohan and MeeraThe Lake Pavilion, 23 to 26 AprChange who shares",
    );
  });

  it.each([
    ["the wedding asks nothing of it", { ...ASKED, travel: null, rooms: null }, EMPTY_DRAFT],
    [
      "nobody comes",
      ASKED,
      [MEHENDI, SANGEET].reduce(
        (from, functionId) => withAnswer(from, { guestId: ROHAN, functionId, isComing: false }),
        EMPTY_DRAFT,
      ),
    ],
  ])("is no step where %s", async (_when, household, draft) => {
    await opened(household, draft);
    expect(router.replace).toHaveBeenCalledWith("/rsvp/check");
  });

  it("asks for the room alone where the wedding asks no more", async () => {
    await opened({ ...ASKED, travel: null });
    expect(words()).toContain("Where will you stay?");
    expect(words()).toContain("Do you need a room?");
    expect(words()).not.toContain("The way there");
  });
});

describe("the journey, after the reply", () => {
  const told = { ...SENT, travel: { arrival: [FLIGHT], departure: [] } };
  const flying = withWay(withFood(EMPTY_DRAFT, ROHAN, "veg"), "arrival", {
    ...{ mode: "flight", number: "6e 2131", date: "2027-04-23", time: "13:05", needsPickup: true },
  });

  it("goes to AMPM on its own, once, and back to the thank you", async () => {
    const calls = await opened(SENT, flying, told);
    expect(words()).not.toContain("of 7");
    await pressed("Send to the RSVP team");
    expect(calls.filter(({ path }) => path === "/rsvp/travel").map(({ body }) => body)).toEqual([
      {
        arrival: {
          ...{ mode: "flight", number: "6e 2131", date: "2027-04-23", time: "13:05" },
          needsPickup: true,
        },
        departure: null,
        stay: null,
      },
    ]);
    expect(router.push).toHaveBeenCalledWith("/rsvp/done");
    expect(keptDraft().travel).toEqual(EMPTY_DRAFT.travel);
  });

  it("is not sent empty", async () => {
    const calls = await opened(SENT);
    await pressed("Send to the RSVP team");
    expect(words()).toContain("Tell us how you travel, or whether you need a room");
    expect(calls.some(({ path }) => path === "/rsvp/travel")).toBe(false);
  });

  it("is read again when the team has written it meanwhile, and nothing typed is lost", async () => {
    const changed = refusal({
      ...{ status: 409, code: "conflict", message: RSVP_REPLY_REFUSAL_MESSAGES.changed },
      details: [{ path: "reason", message: "changed" }],
    });
    const calls = await opened(SENT, flying, changed);
    await pressed("Send to the RSVP team");
    expect(words()).toContain(RSVP_REPLY_REFUSAL_MESSAGES.changed);
    expect(calls.filter(({ path }) => path === "/rsvp/household")).toHaveLength(2);
    expect(keptDraft().travel.arrival.number).toBe("6e 2131");
  });

  it("knows the day they told before", async () => {
    const leaving = withWay(EMPTY_DRAFT, "departure", { mode: "road", date: "2027-04-22" });
    await opened(told, leaving);
    await pressed("Send to the RSVP team");
    expect(words()).toContain("Choose a day near the wedding");
    await typeInto(field("#rsvp-departure-date"), "2027-04-24");
    const late = {
      ...told,
      travel: { arrival: [{ ...FLIGHT, date: "2027-04-25" }], departure: [] },
    };
    page?.unmount();
    await opened(late, withWay(leaving, "departure", { date: "2027-04-24" }));
    await pressed("Send to the RSVP team");
    expect(words()).toContain("This is before the day you arrive");
  });

  it("is over once everything is told", async () => {
    await opened({
      ...SENT,
      travel: { arrival: [FLIGHT], departure: [FLIGHT] },
      rooms: { needsRoom: "no", kept: [] },
    });
    expect(router.replace).toHaveBeenCalledWith("/rsvp/done");
  });
});
