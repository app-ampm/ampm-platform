// @vitest-environment jsdom
import { buttonNamed, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpAskPage } from "./ask-page";
import { RsvpDonePage } from "./done-page";
import { EMPTY_DRAFT, withFood } from "./rsvp-draft";
import {
  answering,
  HOUSEHOLD,
  keptDraft,
  open,
  OPEN,
  refusal,
  ROHAN,
  SESSION,
  settle,
  signedIn,
  typeInto,
} from "./rsvp.test-utils";

/* GR-07, the thank you, and GR-09, a message to the RSVP team (AC-10.13; D-369). */

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let page: Mounted | null = null;
const words = () => page?.host.textContent ?? "";
const pressed = async (name: string) => {
  if (page === null) throw new Error("No page");
  await press(buttonNamed(page.host, name));
  await settle();
};

afterEach(() => {
  page?.unmount();
  page = null;
  window.sessionStorage.clear();
  router.push.mockClear();
  router.replace.mockClear();
  vi.unstubAllGlobals();
});

/** Rohan comes to both and eats Jain food; Meera doesn't come. */
const SENT = {
  ...HOUSEHOLD,
  sentAt: "2027-01-12T10:00:00.000Z",
  guests: HOUSEHOLD.guests.map((guest) =>
    guest.id === ROHAN
      ? {
          ...guest,
          dietaryPreference: "jain",
          answers: guest.answers.map((answer) => ({ ...answer, isComing: true })),
        }
      : guest,
  ),
};
const API = { "/rsvp/open": OPEN, "/rsvp/household": SENT };

describe("the thank you", () => {
  it("says who is on the list, when, and what was sent", async () => {
    signedIn();
    answering(API);
    page = await open(RsvpDonePage, "");
    expect(words()).toContain("See you in Udaipur");
    expect(words()).toContain("MehendiSat 24, 3 pm");
    expect(words()).toContain("RohanJain");
    expect(words()).toContain("MeeraNot coming");
    expect(words()).not.toContain("WhatsApp");
  });

  it("shows the journey as it is known, and asks for what is still to tell (GR-05)", async () => {
    const flight = {
      ...{ mode: "flight", number: null, date: "2027-04-23", time: null },
      ...{ needsPickup: false, people: ["Rohan"] },
    };
    const travel = { arrival: [flight], departure: [] };
    signedIn();
    answering({ ...API, "/rsvp/household": { ...SENT, travel, rooms: null } });
    page = await open(RsvpDonePage, "");
    expect(words()).toContain("Your journeyFlight, lands 23 AprRohanTell us how you travel");
    const link = [...page.host.querySelectorAll("a")].find(({ textContent }) =>
      textContent?.includes("Tell us how you travel"),
    );
    expect(link?.getAttribute("href")).toBe("/rsvp/travel");
    page.unmount();
    const rooms = { needsRoom: "yes", kept: [] };
    answering({
      ...API,
      "/rsvp/household": { ...SENT, travel: { ...travel, departure: [flight] }, rooms },
    });
    page = await open(RsvpDonePage, "");
    expect(words()).toContain("Your journey and room");
    expect(words()).toContain("You need a room");
    expect(words()).not.toContain("Tell us");
  });

  it("AC-10.9: says whose ID AMPM has for the hotel, and leads to sending the others", async () => {
    const identity = (isReceived: boolean) => [{ guestId: ROHAN, isReceived }];
    signedIn();
    answering({ ...API, "/rsvp/household": { ...SENT, identity: identity(false) } });
    page = await open(RsvpDonePage, "");
    // Drawn twice, for a phone and for a desk, and only one of them is on screen.
    expect(words()).toContain("Still to send: RohanSend the ID");
    expect(page.host.querySelector('a[href="/rsvp/identity"]')?.textContent).toBe("Send the ID");
    page.unmount();
    answering({ ...API, "/rsvp/household": { ...SENT, identity: identity(true) } });
    page = await open(RsvpDonePage, "");
    expect(words()).toContain("ID for the hotelRohanWe have it");
    expect(page.host.querySelector('a[href="/rsvp/identity"]')).toBeNull();
  });

  it("thanks a household that doesn’t come, with nothing for its calendar", async () => {
    const [, meera] = HOUSEHOLD.guests;
    signedIn();
    answering({ ...API, "/rsvp/household": { ...SENT, guests: [meera] } });
    page = await open(RsvpDonePage, "");
    expect(words()).toContain("Thank you for telling us");
    expect(words()).not.toContain("Add to my calendar");
    expect(words()).toContain("Ask for a correction");
  });

  it("asks for a file at the press, with the guest’s own session, and keeps the page when it is refused", async () => {
    signedIn();
    const down = refusal({ status: 503, code: "unavailable", message: "Try again soon." });
    const calls = answering({ ...API, "/rsvp/files": down });
    page = await open(RsvpDonePage, "");
    expect(calls.some(({ path }) => path === "/rsvp/files")).toBe(false);
    await pressed("Add to my calendar");
    expect(calls.at(-1)).toEqual({
      path: "/rsvp/files",
      body: { as: "calendar" },
      bearer: `Bearer ${SESSION}`,
    });
    expect(page.host.querySelector("[role=alert], [role=status]")).not.toBeNull();
    expect(words()).toContain("See you in Udaipur");
  });

  it("says that answers changed on this device weren’t sent, once another sent the reply", async () => {
    signedIn(true, withFood(EMPTY_DRAFT, ROHAN, "veg"));
    answering(API);
    page = await open(RsvpDonePage, "");
    expect(words()).toContain("so what you changed here wasn’t");
    expect(words()).toContain("RohanJain");
  });

  it("is not there before a reply is", async () => {
    signedIn();
    answering({ ...API, "/rsvp/household": HOUSEHOLD });
    page = await open(RsvpDonePage, "");
    expect(router.replace).toHaveBeenCalledWith("/rsvp/coming");
  });
});

describe("a message to the RSVP team", () => {
  const message = () => page?.host.querySelector<HTMLElement>("#rsvp-message") as HTMLElement;

  it("is a correction once the reply is sent, and leads back to it", async () => {
    signedIn();
    const calls = answering({ ...API, "/rsvp/ask": { ok: true } });
    page = await open(RsvpAskPage, "");
    expect(words()).toContain("What’s changed?");
    await pressed("Send to the RSVP team");
    expect(words()).toContain("Write your message");
    expect(document.activeElement).toBe(message());
    await typeInto(message(), "Meera is coming after all.");
    expect(keptDraft().ask.message).toBe("Meera is coming after all.");
    await press(page.host.querySelector("input[value=call]") as HTMLElement);
    await pressed("Send to the RSVP team");
    expect(calls.at(-1)).toMatchObject({
      path: "/rsvp/ask",
      body: { message: "Meera is coming after all.", answerBy: "call" },
    });
    expect(words()).toContain("They’ll call the number the family gave us.");
    expect(page.host.querySelector("a[href='/rsvp/done']")).not.toBeNull();
    expect(keptDraft().ask).toEqual(EMPTY_DRAFT.ask);
  });

  it("is a question before it, answered by email only where the family gave an address", async () => {
    signedIn();
    answering({ ...API, "/rsvp/household": HOUSEHOLD });
    page = await open(RsvpAskPage, "");
    expect(words()).toContain("Ask the RSVP team");
    expect(page.host.querySelector("input[value=email]")).toBeNull();
    page.unmount();
    answering({ ...API, "/rsvp/household": { ...HOUSEHOLD, canEmail: true } });
    page = await open(RsvpAskPage, "");
    expect(page.host.querySelector("input[value=email]")).not.toBeNull();
  });

  it("stays as it was written when it can’t be sent", async () => {
    signedIn();
    answering({ ...API, "/rsvp/ask": "offline" });
    page = await open(RsvpAskPage, "");
    await typeInto(message(), "Is there a lift?");
    await pressed("Send to the RSVP team");
    expect(words()).toContain("You’re offline, or the line is bad. Try again.");
    expect(keptDraft().ask.message).toBe("Is there a lift?");
  });
});
