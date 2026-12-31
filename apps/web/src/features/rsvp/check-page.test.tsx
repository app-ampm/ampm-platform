// @vitest-environment jsdom
import { RSVP_REPLY_REFUSAL_MESSAGES, type RsvpReplyRefusal } from "@ampm/core";
import { buttonNamed, press, type Mounted } from "@ampm/web-forms/testing";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpCheckPage } from "./check-page";
import {
  EMPTY_DRAFT,
  withAnswer,
  withFood,
  withNeeds,
  withRoom,
  withWay,
  type RsvpDraft,
} from "./rsvp-draft";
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
  SESSION,
  settle,
  signedIn,
} from "./rsvp.test-utils";

/* GR-06, the whole reply and the one press that sends it (AC-10.1, AC-10.13, AC-26.1; D-369). */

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

const off = { guestId: ROHAN, functionId: MEHENDI, isComing: false };
const ANSWERED = withNeeds(withFood(withAnswer(EMPTY_DRAFT, off), ROHAN, "jain"), ROHAN, {
  allergies: "Peanuts",
  help: "A wheelchair",
});
const SENT = { ...HOUSEHOLD, sentAt: "2027-01-12T10:00:00.000Z" };
const API = { "/rsvp/open": OPEN, "/rsvp/household": HOUSEHOLD, "/rsvp/reply": SENT };
const opened = async (draft: RsvpDraft = ANSWERED, api: object = API) => {
  signedIn(true, draft);
  const calls = answering({ ...api });
  page = await open(RsvpCheckPage, "");
  return calls;
};
const refusedAs = (reason: RsvpReplyRefusal) =>
  refusal({
    status: 409,
    code: "conflict",
    message: RSVP_REPLY_REFUSAL_MESSAGES[reason],
    details: [{ path: "reason", message: reason }],
  });

describe("the reply before it is sent", () => {
  it("says every answer in words, not by colour alone", async () => {
    await opened();
    expect(words()).toContain(
      "RohanJainNot coming to MehendiAllergies: PeanutsNeeds: A wheelchair",
    );
    expect(words()).toContain("MeeraNot coming");
    expect(words()).toContain("Once sent, only the RSVP team can change it.");
    const edits = [...(page?.host.querySelectorAll("a") ?? [])].filter((link) =>
      link.textContent?.endsWith("Edit"),
    );
    expect(edits.map((edit) => [edit.textContent, edit.getAttribute("href")])).toEqual([
      ["Who’s coming to whatEdit", "/rsvp/coming"],
      ["What everyone eatsEdit", "/rsvp/meals"],
    ]);
  });

  it("lists the journey and the room where the wedding asks for them, and sends them along (GR-05)", async () => {
    const asked = {
      ...HOUSEHOLD,
      wedding: { ...HOUSEHOLD.wedding, asksTravel: true, asksRooms: true },
      travel: { arrival: [], departure: [] },
      rooms: { needsRoom: "unknown", kept: [] },
    };
    const api = { ...API, "/rsvp/household": asked };
    await opened(ANSWERED, api);
    expect(words()).toContain("6 of 7");
    expect(words()).toContain("How you travel, or your roomEdit");
    page?.unmount();
    const travelling = withRoom(
      withWay(ANSWERED, "arrival", {
        ...{ mode: "train", number: "12951", date: "2027-04-23", needsPickup: true },
      }),
      { needsRoom: "no" },
    );
    const calls = await opened(travelling, api);
    for (const line of [
      // One row for a way, with the car under its journey.
      "The way thereTrain 12951, arrives 23 AprPick us up at the station",
      "You don’t need a room",
    ])
      expect(words()).toContain(`${line}Edit`);
    await pressed("Send our reply");
    const { body } = calls.find(({ path }) => path === "/rsvp/reply") ?? {};
    expect(body).toMatchObject({
      travel: {
        arrival: { mode: "train", number: "12951", time: null, needsPickup: true },
        departure: null,
        stay: { needsRoom: "no", wishes: null },
      },
    });
    page?.unmount();
    // A day left out leads back to it.
    await opened(withWay(ANSWERED, "departure", { mode: "road" }), api);
    expect(router.replace).toHaveBeenCalledWith("/rsvp/travel");
  });

  it("goes back for whoever hasn’t said what they eat", async () => {
    await opened(EMPTY_DRAFT);
    expect(router.replace).toHaveBeenCalledWith("/rsvp/meals");
  });
});

describe("sending it", () => {
  it("sends it with the guest’s own session, empties the answers and leads to the thank you", async () => {
    const calls = await opened();
    await pressed("Send our reply");
    const [reply] = calls.filter(({ path }) => path === "/rsvp/reply");
    expect(reply?.bearer).toBe(`Bearer ${SESSION}`);
    expect(reply?.body).toMatchObject({
      sendId: expect.stringMatching(/^[0-9a-f-]{36}$/u),
      guests: [{ id: ROHAN, dietaryPreference: "jain", allergiesText: "Peanuts" }, {}],
      added: [],
    });
    expect(keptDraft()).toEqual(EMPTY_DRAFT);
    expect(router.replace).toHaveBeenCalledWith("/rsvp/done");
  });

  it("is the same reply when it is sent again over a bad line (AC-26.1)", async () => {
    const calls = await opened(ANSWERED, { ...API, "/rsvp/reply": "offline" });
    await pressed("Send our reply");
    expect(words()).toContain("You’re offline, or the line is bad. Try again.");
    await pressed("Send our reply");
    const ids = calls
      .filter(({ path }) => path === "/rsvp/reply")
      .map(({ body }) => (body as { sendId: string }).sendId);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
    expect(keptDraft()).toMatchObject({ food: { [ROHAN]: "jain" }, sendId: ids[0] });
  });

  it("reads the household again when the invitation has changed, and says so", async () => {
    const calls = await opened(ANSWERED, { ...API, "/rsvp/reply": refusedAs("changed") });
    await pressed("Send our reply");
    expect(words()).toContain(RSVP_REPLY_REFUSAL_MESSAGES.changed);
    expect(calls.filter(({ path }) => path === "/rsvp/household")).toHaveLength(2);
    expect(keptDraft().food).toEqual({ [ROHAN]: "jain" });
  });

  it("offers to open the page again when AMPM’s words are newer", async () => {
    await opened(ANSWERED, { ...API, "/rsvp/reply": refusedAs("notice") });
    await pressed("Send our reply");
    expect(words()).toContain(RSVP_REPLY_REFUSAL_MESSAGES.notice);
    expect(buttonNamed(page?.host as HTMLElement, "Open the page again")).toBeTruthy();
  });

  it("waits as long as the API says, after too many tries", async () => {
    const tooMany = { status: 429, code: "rate_limited", message: "Wait.", retryAfter: 42 };
    await opened(ANSWERED, { ...API, "/rsvp/reply": refusal(tooMany) });
    await pressed("Send our reply");
    expect(words()).toMatch(/Try again in 0:4[12]/u);
  });
});

describe("messages on WhatsApp (U-10, D-373)", () => {
  const ASKED = "Send us news of this wedding on WhatsApp, to the number the family gave us";
  const tick = () => page?.host.querySelector<HTMLInputElement>("#rsvp-whatsapp") ?? null;
  const sent = async (draft = ANSWERED, household: object = HOUSEHOLD, isPressed = false) => {
    const calls = await opened(draft, { ...API, "/rsvp/household": household });
    if (isPressed) await act(async () => tick()?.click());
    await pressed("Send our reply");
    const { body } = calls.find(({ path }) => path === "/rsvp/reply") ?? {};
    return (body as { takesWhatsapp: boolean | null }).takesWhatsapp;
  };

  it("asks with an empty tick, and sends what they pressed", async () => {
    await opened();
    expect(words()).toContain(ASKED);
    expect(tick()?.checked).toBe(false);
    page?.unmount();
    expect(await sent()).toBe(false);
    page?.unmount();
    expect(await sent(ANSWERED, HOUSEHOLD, true)).toBe(true);
  });

  it("shows a yes they gave before, which they can take back", async () => {
    const saidYes = { ...HOUSEHOLD, takesWhatsapp: true };
    expect(await sent(ANSWERED, saidYes)).toBe(true);
    page?.unmount();
    expect(await sent(ANSWERED, saidYes, true)).toBe(false);
  });

  it("does not ask a household AMPM has no number of, or one that comes to nothing", async () => {
    expect(await sent(ANSWERED, { ...HOUSEHOLD, takesWhatsapp: null })).toBeNull();
    page?.unmount();
    const nobody = withAnswer(ANSWERED, { ...off, functionId: SANGEET });
    expect(await sent(nobody)).toBeNull();
    expect(words()).not.toContain(ASKED);
  });
});
