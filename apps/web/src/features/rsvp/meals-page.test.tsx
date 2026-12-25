// @vitest-environment jsdom
import { buttonNamed, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpMealsPage } from "./meals-page";
import { EMPTY_DRAFT, withAnswer, withBrought } from "./rsvp-draft";
import {
  answering,
  HOUSEHOLD,
  keptDraft,
  MEHENDI,
  open,
  OPEN,
  ROHAN,
  SANGEET,
  settle,
  signedIn,
  typeInto,
} from "./rsvp.test-utils";

/* GR-04, what everybody eats and needs (AC-10.3, D-369). Meera comes to nothing, so nobody asks what she eats. */

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let page: Mounted | null = null;
const words = () => page?.host.textContent ?? "";
const pressed = async (name: string) => {
  if (page === null) throw new Error("No page");
  await press(buttonNamed(page.host, name));
  await settle();
};
const food = (value: string, id = ROHAN): HTMLInputElement => {
  const found = page?.host.querySelector<HTMLInputElement>(
    `input[name="rsvp-food-${id}"][value="${value}"]`,
  );
  if (!found) throw new Error(`No ${value} for ${id}`);
  return found;
};
const allergies = () =>
  page?.host.querySelector<HTMLTextAreaElement>(`#rsvp-needs-${ROHAN}-allergies`) ?? null;

afterEach(() => {
  page?.unmount();
  page = null;
  window.sessionStorage.clear();
  router.push.mockClear();
  router.replace.mockClear();
  vi.unstubAllGlobals();
});

const opened = async (draft = EMPTY_DRAFT, household: object = HOUSEHOLD) => {
  signedIn(true, draft);
  answering({ "/rsvp/open": OPEN, "/rsvp/household": household });
  page = await open(RsvpMealsPage, "");
};

describe("what everybody eats", () => {
  it("asks for whoever comes, and for nobody else", async () => {
    await opened();
    expect(words()).toContain("What Rohan eats");
    expect(words()).not.toContain("Meera");
    expect(words()).toContain("The family never sees allergies or needs.");
  });

  it("goes on to the journey, or the room, where the wedding asks for them (GR-05)", async () => {
    const travel = { arrival: [], departure: [] };
    const rooms = { needsRoom: "unknown", kept: [] };
    await opened(EMPTY_DRAFT, { ...HOUSEHOLD, travel, rooms });
    await press(food("veg"));
    await pressed("Next, how you travel");
    expect(router.push).toHaveBeenCalledWith("/rsvp/travel");
    page?.unmount();
    await opened(EMPTY_DRAFT, { ...HOUSEHOLD, rooms });
    expect(words()).toContain("Next, your room");
  });

  it("goes on once everybody who comes has a choice, and takes focus to the first who hasn’t", async () => {
    await opened(withBrought(EMPTY_DRAFT, { id: "priya", name: "Priya Nair", ageBand: "adult" }));
    await press(food("veg"));
    await pressed("Next, check");
    expect(router.push).not.toHaveBeenCalled();
    expect(words().match(/Choose what they eat/gu)).toHaveLength(1);
    expect(document.activeElement).toBe(food("veg", "priya"));
    await press(food("non_veg", "priya"));
    expect(words()).not.toContain("Choose what they eat");
    await pressed("Next, check");
    expect(router.push).toHaveBeenCalledWith("/rsvp/check");
    expect(keptDraft().food).toEqual({ [ROHAN]: "veg", priya: "non_veg" });
  });

  it("starts from what AMPM knows already", async () => {
    const [rohan, ...others] = HOUSEHOLD.guests;
    if (rohan === undefined) throw new Error("No guest");
    const known = { ...HOUSEHOLD, guests: [{ ...rohan, dietaryPreference: "jain" }, ...others] };
    signedIn();
    answering({ "/rsvp/open": OPEN, "/rsvp/household": known });
    page = await open(RsvpMealsPage, "");
    expect(food("jain").checked).toBe(true);
    await pressed("Next, check");
    expect(router.push).toHaveBeenCalledWith("/rsvp/check");
  });

  it("keeps an allergy as it is written, and shows it over the choice", async () => {
    await opened();
    expect(allergies()).toBeNull();
    await pressed("Add an allergy or need");
    await typeInto(allergies() as HTMLElement, "Peanuts");
    expect(buttonNamed(page?.host as HTMLElement, "Peanuts").ariaExpanded).toBe("true");
    await typeInto(allergies() as HTMLElement, "x".repeat(600));
    expect(keptDraft().needs[ROHAN]?.allergies).toHaveLength(500);
  });

  it("opens the words for a choice of Other", async () => {
    await opened();
    await press(food("other"));
    expect(allergies()).not.toBeNull();
  });

  it("leads on when nobody comes: there is nothing to ask", async () => {
    await opened(
      [MEHENDI, SANGEET].reduce(
        (from, functionId) => withAnswer(from, { guestId: ROHAN, functionId, isComing: false }),
        EMPTY_DRAFT,
      ),
    );
    expect(router.replace).toHaveBeenCalledWith("/rsvp/check");
  });
});
