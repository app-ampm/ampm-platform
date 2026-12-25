// @vitest-environment jsdom
import { buttonNamed, byId, press, type Mounted } from "@ampm/web-forms/testing";
import { RSVP_ERRORS, RSVP_NOTICES } from "@ampm/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RsvpCheckPage } from "./check-page";
import { EMPTY_DRAFT, withFood } from "./rsvp-draft";
import { RsvpErrorPage } from "./rsvp-error-page";
import { RSVP_LANGUAGE_KEY } from "./rsvp-language";
import {
  answering,
  goneAs,
  HOUSEHOLD,
  open,
  OPEN,
  refusal,
  ROHAN,
  settle,
  signedIn,
} from "./rsvp.test-utils";
import { RsvpWelcomePage } from "./welcome-page";

/* English or Hindi on the guest pages (AC-16.4, D-371). */

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/features/errors/error-reporter", () => ({ errorReporter: { report: vi.fn() } }));

let page: Mounted | null = null;
const words = () => page?.host.textContent ?? "";
const pressed = async (name: string) => {
  if (page === null) throw new Error("No page");
  await press(buttonNamed(page.host, name));
  await settle();
};
const inBrowserOf = (language: string) =>
  vi.spyOn(window.navigator, "language", "get").mockReturnValue(language);

afterEach(() => {
  page?.unmount();
  page = null;
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the language of the guest pages", () => {
  it("changes at a press, with the browser told, the link opened once and the tab keeping it", async () => {
    const calls = answering({ "/rsvp/open": OPEN });
    page = await open(RsvpWelcomePage);
    expect(buttonNamed(page.host, "English").getAttribute("aria-pressed")).toBe("true");
    await pressed("हिन्दी");
    expect(words()).toContain("दोनों परिवार आपको The Lake Pavilion, Udaipur में आमंत्रित करते हैं");
    expect(words()).toContain("24–26 अप्रैल 2027");
    expect(page.host.querySelector("details summary")?.textContent).toBe("गोपनीयता की सूचना");
    expect(document.documentElement.lang).toBe("hi");
    expect(document.title).toBe("शादी का निमंत्रण");
    expect(calls).toHaveLength(1);

    page.unmount();
    page = await open(RsvpWelcomePage);
    expect(byId("rsvp-welcome").textContent).toBe("Rhea & Aarav");
    expect(words()).toContain("निमंत्रण का जवाब दें");
  });

  it("starts in Hindi for a household that reads it, until they press English", async () => {
    answering({ "/rsvp/open": { ...OPEN, language: "hi" } });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("निमंत्रण का जवाब दें");
    await pressed("English");
    page.unmount();
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("Reply to the invitation");
  });

  it("starts in Hindi in a browser set to it, and opens the link once", async () => {
    inBrowserOf("hi-IN");
    const calls = answering({ "/rsvp/open": OPEN });
    page = await open(RsvpWelcomePage);
    expect(words()).toContain("निमंत्रण का जवाब दें");
    expect(calls).toHaveLength(1);
  });

  it("is offered in its own words on a page that stands alone", async () => {
    answering({ "/rsvp/open": goneAs("expired") });
    page = await open(RsvpWelcomePage);
    await pressed("हिन्दी में पढ़ें");
    expect(byId("rsvp-gone").textContent).toBe("यह लिंक अब काम नहीं करता");
    await pressed("Read in English");
    expect(byId("rsvp-gone").textContent).toBe("This link has stopped working");
  });
});

describe("a reply in Hindi", () => {
  it("says so in Hindi when a page fails", async () => {
    window.sessionStorage.setItem(RSVP_LANGUAGE_KEY, "hi");
    vi.spyOn(console, "error").mockReturnValue();
    answering({ "/rsvp/open": OPEN });
    page = await open(() => <RsvpErrorPage error={new Error("broken")} retry={() => undefined} />);
    expect(page.host.querySelector("h1")?.textContent).toBe("हमारी तरफ़ कुछ गड़बड़ हुई");
  });

  it("names the notice that was on the page, and says in Hindi why it was refused", async () => {
    window.sessionStorage.setItem(RSVP_LANGUAGE_KEY, "hi");
    signedIn(true, withFood(EMPTY_DRAFT, ROHAN, "veg"));
    const calls = answering({
      "/rsvp/open": OPEN,
      "/rsvp/household": HOUSEHOLD,
      "/rsvp/reply": refusal({ status: 403, code: "forbidden", message: RSVP_ERRORS.noRoom }),
    });
    page = await open(RsvpCheckPage, "");
    await pressed("हमारा जवाब भेजें");
    expect(calls.at(-1)?.body).toMatchObject({ noticeVersion: RSVP_NOTICES.hi.version });
    expect(page.host.querySelector("[role='alert']")?.textContent).toContain(
      "आप अपने निमंत्रण में बताए गए लोगों से ज़्यादा को नहीं ला सकते।",
    );
  });
});
