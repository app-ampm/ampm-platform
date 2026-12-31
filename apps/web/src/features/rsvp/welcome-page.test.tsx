// @vitest-environment jsdom
import { buttonNamed, byId, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RSVP_LINK_KEY, RSVP_SESSION_KEY } from "./rsvp-session";
import {
  answering,
  FOUND,
  goneAs,
  open,
  OPEN,
  refusal,
  SECRET,
  settle,
  SHARED,
  typeInto,
} from "./rsvp.test-utils";
import { RsvpWelcomePage } from "./welcome-page";

/* GR-01, the invitation, and GR-08, a link that no longer opens one (D-364, D-367). */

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

describe("the invitation", () => {
  it("takes the link out of the address bar, keeps it in the tab and says whose wedding it is", async () => {
    const calls = answering({ "/rsvp/open": OPEN });
    page = await open(RsvpWelcomePage);
    expect(window.location.hash).toBe("");
    expect(window.sessionStorage.getItem(RSVP_LINK_KEY)).toBe(SECRET);
    expect(calls).toEqual([{ path: "/rsvp/open", body: { token: SECRET }, bearer: null }]);
    expect(byId("rsvp-welcome").textContent).toBe("Rhea & Aarav");
    expect(words()).toContain(
      "The families invite you to The Lake Pavilion, Udaipur, 24 to 26 April 2027.",
    );
    expect(words()).toContain("Please reply by Thursday 1 April.");
    expect(page.host.querySelector("a[href='tel:+919820011122']")).not.toBeNull();
  });

  it("names the side whose link it is, and shows the notice before anything is typed", async () => {
    answering({ "/rsvp/open": SHARED });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("The bride’s family invites you");
    expect(page.host.querySelector("details summary")?.textContent).toBe("Privacy notice");
  });

  it("opens a household from its own link, and keeps its session until they say it is theirs", async () => {
    const calls = answering({ "/rsvp/open": OPEN, "/rsvp/start": FOUND });
    page = await open(RsvpWelcomePage);
    await pressed("Reply to the invitation");
    expect(calls.at(-1)).toEqual({ path: "/rsvp/start", body: { token: SECRET }, bearer: null });
    expect(router.push).toHaveBeenCalledWith("/rsvp/household");
    const kept: unknown = JSON.parse(window.sessionStorage.getItem(RSVP_SESSION_KEY) ?? "null");
    expect(kept).toMatchObject({ token: FOUND.sessionToken, isConfirmed: false });
  });

  it("asks nothing yet on a link that many hold: the next page asks who they are", async () => {
    const calls = answering({ "/rsvp/open": SHARED });
    page = await open(RsvpWelcomePage);
    await pressed("Reply to the invitation");
    expect(calls).toHaveLength(1);
    expect(router.push).toHaveBeenCalledWith("/rsvp/household");
  });

  it("opens again from the tab after a refresh, without the link in the address", async () => {
    window.sessionStorage.setItem(RSVP_LINK_KEY, SECRET);
    const calls = answering({ "/rsvp/open": OPEN });
    page = await open(RsvpWelcomePage, "");
    expect(calls[0]?.body).toEqual({ token: SECRET });
    expect(words()).toContain("Rhea & Aarav");
  });
});

describe("a link that opens nothing", () => {
  it("says so without a link, and calls nothing", async () => {
    const calls = answering({});
    page = await open(RsvpWelcomePage, "");
    expect(words()).toContain("Open the link from the message your invitation came in.");
    expect(calls).toEqual([]);
  });

  it("offers a new link for one that was replaced, and says it goes to the number the family gave", async () => {
    const calls = answering({
      "/rsvp/open": goneAs("stopped"),
      "/rsvp/new-link": { result: "held" },
    });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("Or call the RSVP team+91 98200 11122, 10 am to 7 pm");
    await pressed("Get a new link");
    expect(document.activeElement).toBe(byId("rsvp-name"));
    await typeInto(byId("rsvp-name"), "Rohan Kapoor");
    await typeInto(byId("rsvp-phone"), "98200 14522");
    await pressed("Ask for a new link");
    const claim = { name: "Rohan Kapoor", phone: "98200 14522", botToken: "bot-token" };
    expect(calls.at(-1)?.body).toEqual({ token: SECRET, ...claim });
    expect(words()).toContain("They’ll send a new link to the number the family gave us");
  });

  it.each([
    ["over", "The wedding is over"],
    ["unknown", "Some of it may be missing"],
  ] as const)("offers none for one that is %s, only the team’s number", async (state, said) => {
    answering({ "/rsvp/open": goneAs(state) });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain(said);
    expect(page.host.querySelector("button:not([lang])")).toBeNull();
    expect(words()).toContain("Call the RSVP team");
    expect(words()).not.toContain("Or call");
  });

  it("looks the same for a secret AMPM knows nothing of as for a switched-off guest list", async () => {
    answering({
      "/rsvp/open": refusal({ status: 404, code: "not_found", message: "Not found" }),
    });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("This link has stopped working");
    expect(words()).toContain("Ask whoever sent you the invitation.");
  });

  it("tries again by itself when asked, after the line was down", async () => {
    answering({ "/rsvp/open": "offline" });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("You’re offline, or the line is bad.");
    answering({ "/rsvp/open": OPEN });
    await pressed("Try again");
    expect(words()).toContain("Rhea & Aarav");
  });

  it("waits as long as the API asks", async () => {
    answering({
      "/rsvp/open": refusal({
        status: 429,
        code: "rate_limited",
        message: "Too many requests",
        retryAfter: 40,
      }),
    });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("That’s been tried too many times.");
    expect(words()).toMatch(/Try again in/);
  });
});
