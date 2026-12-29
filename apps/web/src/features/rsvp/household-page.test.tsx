// @vitest-environment jsdom
import { CODE_REFUSAL, RSVP_ERRORS, rsvpSessionError } from "@ampm/core";
import { buttonNamed, byId, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpHouseholdPage } from "./household-page";
import { RSVP_CODE_KEY, RSVP_LINK_KEY, RSVP_SESSION_KEY } from "./rsvp-session";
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
const TICKET = "v1.sealed";
/** What everybody is answered, on the list or not. */
const SENT = {
  ...{ ticket: TICKET, expiresInSeconds: 300, resendAfterSeconds: 30 },
  by: ["whatsapp", "email"],
};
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
  /** Who they are, sent. */
  const asked = async () => {
    await typeWho();
    await pressed("Find my invitation");
  };
  /** The code, typed and sent. */
  const enter = async (code: string) => {
    await typeInto(byId("rsvp-code"), code);
    await pressed("Open my invitation");
  };

  it("asks for the code it sent, and shows the household only then, with focus on it", async () => {
    const calls = answering({ "/rsvp/open": SHARED, "/rsvp/find": SENT, "/rsvp/code": FOUND });
    page = await open(RsvpHouseholdPage);
    expect(words()).toContain("We’ll look for your invitation on the bride’s side.");
    await asked();
    expect(calls.at(-1)).toEqual({
      path: "/rsvp/find",
      body: { token: SECRET, ...CLAIM },
      bearer: null,
    });
    expect(words()).toContain(
      "If you’re on the list, a 6-digit code is on its way to +91 98200 14522 on WhatsApp.",
    );
    expect(words()).not.toContain("Kapoor household");
    expect(document.activeElement?.textContent).toBe("Enter your code");
    await enter("482917");
    expect(calls.at(-1)).toEqual({
      path: "/rsvp/code",
      body: { token: SECRET, ticket: TICKET, code: "482917" },
      bearer: null,
    });
    expect(document.activeElement?.textContent).toContain("The Kapoor household");
    expect(window.sessionStorage.getItem(RSVP_CODE_KEY)).toBeNull();
  });

  it("still asks for the code after the phone loaded the page again, and not once it is too old", async () => {
    answering({ "/rsvp/open": SHARED, "/rsvp/find": SENT });
    page = await open(RsvpHouseholdPage);
    await asked();
    page.unmount();
    page = await open(RsvpHouseholdPage);
    expect(words()).toContain("Enter your code");
    page.unmount();
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 301_000);
    page = await open(RsvpHouseholdPage);
    vi.restoreAllMocks();
    expect(words()).toContain("Who are you?");
  });

  it("says that a code was wrong on its field, and what is missing without asking the API", async () => {
    const message = RSVP_ERRORS.wrongCode;
    const calls = answering({
      ...{ "/rsvp/open": SHARED, "/rsvp/find": SENT },
      "/rsvp/code": refusal({
        ...{ status: 400, code: "validation_failed", message },
        details: [{ path: "code", message }],
      }),
    });
    page = await open(RsvpHouseholdPage);
    await asked();
    const before = calls.length;
    await enter("4829");
    expect([calls.length, words()]).toEqual([before, expect.stringContaining(CODE_REFUSAL)]);
    await enter("482917");
    expect(words()).toContain(message);
    expect(byId("rsvp-code").getAttribute("aria-invalid")).toBe("true");
  });

  it("says only that an email may come where no code reaches a mobile", async () => {
    answering({ "/rsvp/open": SHARED, "/rsvp/find": { ...SENT, by: ["email"] } });
    page = await open(RsvpHouseholdPage);
    await asked();
    expect(words()).toContain("and the family gave us your email, a 6-digit code is on its way");
    expect(words()).not.toContain("98200");
  });

  it("goes back to the name and the number for another code", async () => {
    answering({ "/rsvp/open": SHARED, "/rsvp/find": SENT });
    page = await open(RsvpHouseholdPage);
    await asked();
    await pressed("Get a new code, or change my number");
    expect((byId("rsvp-phone") as HTMLInputElement).value).toBe(CLAIM.phone);
    expect(window.sessionStorage.getItem(RSVP_CODE_KEY)).toBeNull();
  });

  it("lets go of the household when the number changes, so the two always belong together", async () => {
    answering({ "/rsvp/open": SHARED, "/rsvp/find": SENT, "/rsvp/code": FOUND });
    page = await open(RsvpHouseholdPage);
    await asked();
    await enter("482917");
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

  it("tells whoever has no code the same as whoever says it isn’t them (AC-10.12)", async () => {
    const first = answering({ "/rsvp/open": SHARED, "/rsvp/find": SENT, "/rsvp/no-code": HELD });
    page = await open(RsvpHouseholdPage);
    await asked();
    await pressed("I didn’t get a code");
    expect(first.at(-1)?.body).toEqual({ token: SECRET, ticket: TICKET });
    const notFound = words();
    expect(notFound).toContain("We’ll confirm your invitation");
    page.unmount();

    const calls = answering({
      ...{ "/rsvp/open": SHARED, "/rsvp/find": SENT, "/rsvp/code": FOUND },
      "/rsvp/not-us": HELD,
    });
    page = await open(RsvpHouseholdPage);
    await pressed("Find my invitation");
    await enter("482917");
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
