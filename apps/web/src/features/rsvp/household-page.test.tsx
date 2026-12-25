// @vitest-environment jsdom
import { rsvpSessionError } from "@ampm/core";
import { buttonNamed, byId, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpHouseholdPage } from "./household-page";
import { RSVP_LINK_KEY, RSVP_SESSION_KEY } from "./rsvp-session";
import {
  answering,
  FOUND,
  open,
  OPEN,
  refusal,
  SECRET,
  SESSION,
  settle,
  SHARED,
  typeInto,
} from "./rsvp.test-utils";

/* GR-02, whose invitation it is (D-364, D-367): the two ways in, "That's not us", and held for the RSVP team. */

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/bot-check/use-bot-check", () => ({
  useBotCheck: () => ({
    ref: () => undefined,
    check: { status: "passed" },
    token: "bot-token",
    reset: () => undefined,
  }),
}));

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

/** The tab as "Reply to the invitation" leaves it. */
function withSession(isConfirmed = false): void {
  window.sessionStorage.setItem(RSVP_LINK_KEY, SECRET);
  const { sessionToken: token, household } = FOUND;
  window.sessionStorage.setItem(
    RSVP_SESSION_KEY,
    JSON.stringify({ token, household, isConfirmed }),
  );
}

const HELD = { result: "held" };
const CLAIM = { name: "Rohan Kapoor", phone: "98200 14522", botToken: "bot-token" };

async function typeWho(): Promise<void> {
  await typeInto(byId("rsvp-name"), CLAIM.name);
  await typeInto(byId("rsvp-phone"), CLAIM.phone);
}

describe("a household’s own link", () => {
  it("shows its name and how many it is, never who, and goes on after the yes", async () => {
    withSession();
    const calls = answering({ "/rsvp/open": OPEN, "/rsvp/confirm": { ok: true } });
    page = await open(RsvpHouseholdPage, "");
    expect(words()).toContain("Is this you?");
    expect(words()).toContain("The Kapoor household2 invited");
    await pressed("Yes, that’s us");
    expect(calls.at(-1)).toEqual({
      path: "/rsvp/confirm",
      body: null,
      bearer: `Bearer ${SESSION}`,
    });
    expect(router.push).toHaveBeenCalledWith("/rsvp/coming");
  });

  it("isn’t asked again once they said it is theirs", async () => {
    withSession(true);
    const calls = answering({ "/rsvp/open": OPEN });
    page = await open(RsvpHouseholdPage, "");
    await pressed("Yes, that’s us");
    expect(calls).toHaveLength(1);
    expect(router.push).toHaveBeenCalledWith("/rsvp/coming");
  });

  it("goes back to the invitation when the tab holds no session", async () => {
    answering({ "/rsvp/open": OPEN });
    page = await open(RsvpHouseholdPage);
    expect(router.replace).toHaveBeenCalledWith("/rsvp");
  });

  it("starts over with the reason when the session has ended", async () => {
    withSession();
    const ended = rsvpSessionError("session_expired");
    const { code, message, details = [] } = ended;
    answering({
      "/rsvp/open": OPEN,
      "/rsvp/confirm": refusal({
        status: 401,
        code,
        message,
        details: details.map((entry) => ({ path: entry.path ?? "", message: entry.message })),
      }),
    });
    page = await open(RsvpHouseholdPage, "");
    await pressed("Yes, that’s us");
    expect(window.sessionStorage.getItem(RSVP_SESSION_KEY)).toBeNull();
    expect(router.replace).toHaveBeenCalledWith("/rsvp");
  });
});

describe("a link that many hold", () => {
  it("finds the household by name and number, shows it under them and moves focus to it", async () => {
    const calls = answering({ "/rsvp/open": SHARED, "/rsvp/find": FOUND });
    page = await open(RsvpHouseholdPage);
    expect(words()).toContain("We’ll look for your invitation on the bride’s side.");
    await typeWho();
    await pressed("Find my invitation");
    expect(calls.at(-1)).toEqual({
      path: "/rsvp/find",
      body: { token: SECRET, ...CLAIM },
      bearer: null,
    });
    expect(document.activeElement?.textContent).toContain("The Kapoor household");
  });

  it("lets go of the household when the number changes, so the two always belong together", async () => {
    answering({ "/rsvp/open": SHARED, "/rsvp/find": FOUND });
    page = await open(RsvpHouseholdPage);
    await typeWho();
    await pressed("Find my invitation");
    await typeInto(byId("rsvp-phone"), "98200 99999");
    expect(words()).not.toContain("The Kapoor household");
    expect(window.sessionStorage.getItem(RSVP_SESSION_KEY)).toBeNull();
    expect(buttonNamed(page.host, "Find my invitation")).toBeDefined();
  });

  it("says a mistake on its field and sends nothing", async () => {
    const calls = answering({ "/rsvp/open": SHARED });
    page = await open(RsvpHouseholdPage);
    await typeInto(byId("rsvp-name"), CLAIM.name);
    await typeInto(byId("rsvp-phone"), "98200");
    await pressed("Find my invitation");
    expect(calls).toHaveLength(1);
    expect(byId("rsvp-phone").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(byId("rsvp-phone"));
  });

  it("tells whoever isn’t found the same as whoever says it isn’t them (AC-10.12)", async () => {
    answering({ "/rsvp/open": SHARED, "/rsvp/find": HELD });
    page = await open(RsvpHouseholdPage);
    await typeWho();
    await pressed("Find my invitation");
    const notFound = words();
    expect(notFound).toContain("We’ll confirm your invitation");
    page.unmount();

    const calls = answering({ "/rsvp/open": SHARED, "/rsvp/find": FOUND, "/rsvp/not-us": HELD });
    page = await open(RsvpHouseholdPage);
    await pressed("Find my invitation");
    await pressed("That’s not us");
    await pressed("Send to the RSVP team");
    expect(calls.at(-1)).toEqual({
      path: "/rsvp/not-us",
      body: CLAIM,
      bearer: `Bearer ${SESSION}`,
    });
    expect(words()).toBe(notFound);
    expect(window.sessionStorage.getItem(RSVP_SESSION_KEY)).toBeNull();
    await pressed("Try another name or number");
    expect(words()).toContain("Who are you?");
  });
});
