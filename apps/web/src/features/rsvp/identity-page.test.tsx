// @vitest-environment jsdom
import { act } from "react";
import {
  IDENTITY_ERRORS,
  RSVP_NOTICE_VERSION,
  RSVP_REPLY_REFUSAL_MESSAGES,
  type RsvpHousehold,
} from "@ampm/core";
import { buttonNamed, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpIdentityPage } from "./identity-page";
import { RSVP_LANGUAGE_KEY } from "./rsvp-language";
import {
  answering,
  HOUSEHOLD,
  MEERA,
  open,
  OPEN,
  refusal,
  ROHAN,
  settle,
  signedIn,
  typeInto,
} from "./rsvp.test-utils";

/* An ID for the hotel, from a guest's own page (AC-10.9, D-393). The people and the files are invented. */

const report = vi.hoisted(() => vi.fn());
vi.mock("@/features/errors/error-reporter", () => ({ errorReporter: { report } }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let page: Mounted | null = null;
const words = () => page?.host.textContent ?? "";
const pressed = async (name: string) => {
  if (page === null) throw new Error("No page");
  await press(buttonNamed(page.host, name));
  await settle();
};
const at = <T extends HTMLElement = HTMLInputElement>(id: string): T => {
  const found = page?.host.querySelector<T>(`#rsvp-identity-${id}`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const choose = (id: string, value: string) =>
  act(async () => {
    const select = at<HTMLSelectElement>(id);
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
/** The pill of a kind of ID, as its radio. */
const kind = (value: string): HTMLInputElement => {
  const found = page?.host.querySelector<HTMLInputElement>(
    `input[name="rsvp-identity-kind"][value="${value}"]`,
  );
  if (!found) throw new Error(`No ${value}`);
  return found;
};
/** Picks a file as the browser's own picker does. */
const pick = (file: File) =>
  act(async () => {
    const input = page?.host.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("No file input");
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

afterEach(() => {
  page?.unmount();
  page = null;
  window.sessionStorage.clear();
  router.push.mockClear();
  router.replace.mockClear();
  vi.unstubAllGlobals();
});

const DOCUMENT = "0192f1a0-0000-7000-8000-0000000000d1";
const FILE = `/rsvp/identity/${DOCUMENT}/file`;
const PHOTO = new File(["a picture"], "passport.jpg", { type: "image/jpeg" });

/** A household whose reply is in, with who is asked and whose came. */
const asked = (...ids: readonly (readonly [guestId: string, isReceived: boolean])[]) =>
  ({
    ...HOUSEHOLD,
    sentAt: "2027-01-12T10:00:00.000Z",
    identity: ids.map(([guestId, isReceived]) => ({ guestId, isReceived })),
  }) satisfies RsvpHousehold;

const opened = async (household: RsvpHousehold, answers: Parameters<typeof answering>[0] = {}) => {
  signedIn();
  const calls = answering({
    "/rsvp/open": OPEN,
    "/rsvp/household": household,
    "/rsvp/identity": { id: DOCUMENT },
    ...answers,
  });
  page = await open(RsvpIdentityPage, "");
  return calls;
};
/** A passport, filled in whole. */
const fillIn = async () => {
  await press(kind("passport"));
  await typeInto(at("reference"), "a123");
  await pick(PHOTO);
  await press(at("consent"));
};

describe("an ID for the hotel", () => {
  it("AC-10.9: goes with their consent and the notice, and leaves nothing on the page", async () => {
    const calls = await opened(asked([ROHAN, false]), { [FILE]: asked([ROHAN, true]) });
    expect(words()).toContain("Rohan");
    expect(words()).toContain("AMPM never takes one");
    await fillIn();
    expect(words()).toContain("Rohan agrees that AMPM keeps this ID");
    expect(words()).toContain("Chosen: passport.jpg");
    await typeInto(at("country"), "India");
    await pressed("Send the ID");
    expect(calls.slice(-2).map(({ path }) => path)).toEqual(["/rsvp/identity", FILE]);
    expect(calls.at(-2)?.body).toEqual({
      guestId: ROHAN,
      noticeVersion: RSVP_NOTICE_VERSION,
      document: {
        ...{ kind: "passport", otherName: null, reference: "A123", issuingCountry: "India" },
        ...{ expiresOn: null, hasConsent: true },
      },
    });
    expect(router.replace).toHaveBeenCalledWith("/rsvp/done");
    expect(Object.values({ ...window.sessionStorage }).join()).not.toMatch(/A123|passport/i);
  });

  it("goes on to the next person, with nothing of the last", async () => {
    await opened(asked([ROHAN, false], [MEERA, false]), {
      [FILE]: asked([ROHAN, true], [MEERA, false]),
    });
    await choose("whose", ROHAN);
    await fillIn();
    await pressed("Send the ID");
    expect(words()).toContain("We have Rohan’s ID. Now the next one.");
    expect(document.activeElement?.textContent).toContain("We have Rohan’s ID");
    expect(words()).toContain("RohanWe have it");
    expect(page?.host.querySelector("h2")?.textContent).toBe("Meera");
    expect([at("reference").value, at("consent").checked]).toEqual(["", false]);
    expect(kind("passport").checked).toBe(false);
    expect(words()).not.toContain("passport.jpg");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("says all that is missing, takes the keyboard to the first, and drops each as it is put right", async () => {
    const calls = await opened(asked([ROHAN, false], [MEERA, false]));
    const before = calls.length;
    await pressed("Send the ID");
    for (const missing of [
      ...["Choose whose ID it is", IDENTITY_ERRORS.kind, "Choose a photo or PDF"],
      ...[IDENTITY_ERRORS.reference, IDENTITY_ERRORS.consent],
    ]) {
      expect(words()).toContain(missing);
    }
    expect(document.activeElement).toBe(at("whose"));
    await typeInto(at("reference"), "a1");
    expect(words()).not.toContain(IDENTITY_ERRORS.reference);
    expect(document.activeElement).toBe(at("whose"));
    expect(calls).toHaveLength(before);
  });

  it("says it all in Hindi too, with nothing left for AMPM to put into it (AC-16.4)", async () => {
    window.sessionStorage.setItem(RSVP_LANGUAGE_KEY, "hi");
    await opened(asked([ROHAN, false]));
    await pressed("पहचान पत्र भेजें");
    expect(words()).toContain("चुनें कि आप क्या भेज रहे हैं");
    // One person is left, so what they send is the first thing missing.
    expect(document.activeElement).toBe(kind("passport"));
    expect(words()).toContain("हम इसे तभी रख सकते हैं जब वे सहमत हों");
    expect(report).not.toHaveBeenCalled();
  });

  it("GP-41: takes no Aadhaar card by another name, and none that has run out", async () => {
    await opened(asked([ROHAN, false]));
    await fillIn();
    await press(kind("other"));
    await pressed("Send the ID");
    expect(words()).toContain(IDENTITY_ERRORS.otherName);
    await typeInto(at("other"), "Adhar card");
    await typeInto(at("expires"), "2020-01-31");
    await pressed("Send the ID");
    expect(words()).toContain(IDENTITY_ERRORS.aadhaar);
    expect(words()).toContain(IDENTITY_ERRORS.expired);
    // A voter ID never runs out: the day goes with the kind.
    await press(kind("voter_id"));
    expect(page?.host.querySelector("#rsvp-identity-expires")).toBeNull();
  });

  it("says what is wrong with a file in words they can act on, and keeps the rest", async () => {
    const refused = refusal({ status: 415, code: "unsupported_media_type", message: "No" });
    await opened(asked([ROHAN, false]), { [FILE]: refused });
    await fillIn();
    await pressed("Send the ID");
    expect(words()).toContain("Send a photo (JPEG or PNG) or a PDF.");
    expect(document.activeElement).toBe(at<HTMLButtonElement>("file"));
    expect(at("reference").value).toBe("a123");

    const unread = { status: 400, code: "validation_failed", message: "No" };
    const details = [{ path: "file", message: "No" }];
    answering({ "/rsvp/identity": { id: DOCUMENT }, [FILE]: refusal({ ...unread, details }) });
    await pressed("Send the ID");
    expect(words()).toContain("without a password");

    const big = new File(["x"], "big.pdf", { type: "application/pdf" });
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    const calls = answering({});
    await pick(big);
    await pressed("Send the ID");
    expect(words()).toContain("over 10 MB");
    expect(calls).toEqual([]);
  });

  it("goes back to the thank you once AMPM has it from somebody else", async () => {
    const message = RSVP_REPLY_REFUSAL_MESSAGES.received;
    const details = [{ path: "reason", message: "received" }];
    await opened(asked([ROHAN, false]), {
      "/rsvp/identity": refusal({ status: 409, code: "conflict", message, details }),
    });
    await fillIn();
    answering({
      "/rsvp/household": asked([ROHAN, true]),
      "/rsvp/identity": refusal({ status: 409, code: "conflict", message, details }),
    });
    await pressed("Send the ID");
    expect(router.replace).toHaveBeenCalledWith("/rsvp/done");
  });

  it("is not there where the wedding asks for none, or before the reply", async () => {
    await opened({ ...asked(), identity: null });
    expect(router.replace).toHaveBeenCalledWith("/rsvp/done");
    page?.unmount();
    router.replace.mockClear();
    await opened({ ...HOUSEHOLD, identity: null });
    expect(router.replace).toHaveBeenCalledWith("/rsvp/coming");
  });
});
