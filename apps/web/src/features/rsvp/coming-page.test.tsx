// @vitest-environment jsdom
import { buttonNamed, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpComingPage } from "./coming-page";
import {
  answering,
  HOUSEHOLD,
  keptDraft,
  open,
  OPEN,
  refusal,
  SESSION,
  settle,
  signedIn,
  typeInto,
} from "./rsvp.test-utils";

/* GR-03, who comes to what (AC-10.2, AC-26.2; D-367). jsdom draws both widths, so a press is found by its label. */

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

const labelled = (label: string): HTMLButtonElement => {
  const found = page?.host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  if (!found) throw new Error(`No button labelled ${label}`);
  return found;
};
const API = { "/rsvp/open": OPEN, "/rsvp/household": HOUSEHOLD };

describe("who comes to what", () => {
  it("starts with everybody coming, but for what AMPM was told already", async () => {
    signedIn();
    const calls = answering(API);
    page = await open(RsvpComingPage, "");
    expect(calls.at(-1)).toEqual({
      path: "/rsvp/household",
      body: null,
      bearer: `Bearer ${SESSION}`,
    });
    expect(labelled("Mehendi, Rohan").ariaPressed).toBe("true");
    expect(labelled("Sangeet, Meera").ariaPressed).toBe("false");
    expect(words()).toContain("RohanAdultBoth");
    expect(words()).toContain("MeeraChildNot coming");
    // Meera isn't asked to the mehendi: no answer to give on a phone, and said in words in the table.
    expect(page.host.querySelector("button[aria-label='Mehendi, Meera']")).toBeNull();
    expect(words()).toContain("Not invited to this one");
  });

  it("says when each function is, and only the day while its time is to come", async () => {
    signedIn();
    answering(API);
    page = await open(RsvpComingPage, "");
    expect(words()).toContain("Mehendi Sat 24, 3 pm");
    expect(words()).toContain("Sangeet Sun 25");
  });

  it("changes one answer at both widths, and keeps it when the page is opened again (AC-26.2)", async () => {
    signedIn();
    answering(API);
    page = await open(RsvpComingPage, "");
    await press(labelled("Mehendi, Rohan"));
    expect(labelled("Mehendi, Rohan").ariaPressed).toBe("false");
    expect(labelled("No, Mehendi, Rohan").ariaPressed).toBe("false");
    expect(words()).toContain("RohanAdult1 of 2");
    page.unmount();

    page = await open(RsvpComingPage, "");
    expect(labelled("Mehendi, Rohan").ariaPressed).toBe("false");
    expect(labelled("Sangeet, Rohan").ariaPressed).toBe("true");
  });

  it("goes on to the meals", async () => {
    signedIn();
    answering(API);
    page = await open(RsvpComingPage, "");
    await pressed("Next, meals");
    expect(router.push).toHaveBeenCalledWith("/rsvp/meals");
  });

  it("asks for the yes first, and reads nothing before it", async () => {
    signedIn(false);
    const calls = answering(API);
    page = await open(RsvpComingPage, "");
    expect(router.replace).toHaveBeenCalledWith("/rsvp/household");
    expect(calls.map(({ path }) => path)).toEqual(["/rsvp/open"]);
  });

  it("leads to what was sent, once the reply is (AC-10.13)", async () => {
    signedIn();
    answering({ ...API, "/rsvp/household": { ...HOUSEHOLD, sentAt: "2027-01-12T10:00:00.000Z" } });
    page = await open(RsvpComingPage, "");
    expect(router.replace).toHaveBeenCalledWith("/rsvp/done");
    expect(page.host.querySelector("button[aria-pressed]")).toBeNull();
  });

  it("can be tried again when the household doesn’t open", async () => {
    signedIn();
    const down = refusal({ status: 429, code: "rate_limited", message: "Wait a little." });
    answering({ ...API, "/rsvp/household": down });
    page = await open(RsvpComingPage, "");
    expect(words()).toContain("We couldn’t open your invitationWait a little.");
    answering(API);
    await pressed("Try again");
    expect(words()).toContain("Who’s coming to what?");
  });
});

describe("whom the household brings (AC-10.4)", () => {
  const field = () => page?.host.querySelector<HTMLInputElement>("#rsvp-bring-name") ?? null;
  const opened = async (mayAdd: number) => {
    signedIn();
    answering({ ...API, "/rsvp/household": { ...HOUSEHOLD, mayAdd } });
    page = await open(RsvpComingPage, "");
  };

  it("says nothing of it to a household that may bring nobody", async () => {
    await opened(0);
    expect(words()).not.toContain("bring");
  });

  it("adds somebody to every function, and stops where the invitation is full", async () => {
    await opened(1);
    expect(words()).toContain("You can bring one more person.");
    await pressed("Add somebody");
    expect(document.activeElement).toBe(field());
    await pressed("Add them");
    expect(words()).toContain("Enter their name");
    await typeInto(field() as HTMLInputElement, "  Priya Nair ");
    await pressed("Add them");
    expect(words()).toContain("Priya NairAdultBoth");
    expect(document.activeElement?.textContent).toContain("Your invitation has no more room.");
    expect(() => buttonNamed(page?.host as HTMLElement, "Add somebody")).toThrow();
    expect(keptDraft().brought).toMatchObject([{ name: "Priya Nair", ageBand: "adult" }]);
  });

  it("takes them off again, with every answer given for them", async () => {
    await opened(2);
    await pressed("Add somebody");
    await typeInto(field() as HTMLInputElement, "Priya");
    await pressed("Add them");
    await press(labelled("Mehendi, Priya"));
    await press(labelled("Remove Priya"));
    expect(document.activeElement?.textContent).toBe("You can bring 2 more people.");
    expect(keptDraft()).toMatchObject({ brought: [], coming: {} });
  });

  it("goes back to where it was on Cancel", async () => {
    await opened(2);
    await pressed("Add somebody");
    await pressed("Cancel");
    expect(field()).toBeNull();
    expect(document.activeElement?.textContent).toBe("You can bring 2 more people.");
  });
});
