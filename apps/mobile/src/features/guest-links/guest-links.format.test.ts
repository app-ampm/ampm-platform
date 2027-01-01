import { linkFixture } from "../guest-help/guest-help.test-utils";
import {
  guestLinksHref,
  lastDayWords,
  linkMark,
  linkName,
  linkSpoken,
  linksViewOf,
  openedWords,
  untilWords,
} from "./guest-links.format";

const NOW = new Date("2026-11-10T06:30:00.000Z");
const shared = (side: "bride" | "groom" | null) => linkFixture({ household: null, side });

describe("a link in words (D-373)", () => {
  it("is called by whose it is", () => {
    expect(linkName(linkFixture())).toBe("Kapoor");
    expect(linkName(shared("bride"))).toBe("Bride’s side");
    expect(linkName(shared(null))).toBe("Everybody");
  });

  it("says how often it was opened", () => {
    const lastOpenedAt = "2026-11-08T06:30:00.000Z";
    expect(openedWords(linkFixture(), NOW)).toBe("Not opened yet");
    expect(openedWords({ timesOpened: 1, lastOpenedAt }, NOW)).toBe("Opened once on 8 November");
    expect(openedWords({ timesOpened: 3, lastOpenedAt }, NOW)).toBe(
      "Opened 3 times, last on 8 November",
    );
  });

  it("says where it stands, and what waits for somebody", () => {
    expect(linkMark(linkFixture())).toEqual({ label: "Never opened", tone: "danger" });
    expect(linkMark(shared("bride"))).toEqual({ label: "Not opened yet", tone: "neutral" });
    expect(linkMark(linkFixture({ timesOpened: 1 })).label).toBe("Opened once");
    expect(linkMark(linkFixture({ timesOpened: 3 })).label).toBe("Opened 3 times");
    expect(linkMark(linkFixture({ state: "expired", timesOpened: 3 })).label).toBe("Ran out");
    expect(linkMark(linkFixture({ state: "stopped" })).label).toBe("Stopped");
  });

  it("says until when it works", () => {
    const opensUntil = "2026-12-01";
    const stoppedAt = "2026-11-08T06:30:00.000Z";
    expect(untilWords({ state: "open", opensUntil, stoppedAt: null }, NOW)).toBe("1 December");
    expect(untilWords({ state: "expired", opensUntil, stoppedAt: null }, NOW)).toBe(
      "Ran out 1 December",
    );
    expect(untilWords({ state: "stopped", opensUntil, stoppedAt }, NOW)).toBe("Stopped 8 November");
    expect(linkSpoken(linkFixture({ opensUntil }), NOW)).toBe(
      "Kapoor. Not opened yet. Works until 1 December",
    );
    expect(lastDayWords({ lastDay: null, opensUntil })).toBe(
      "1 December 2026, when the wedding is over",
    );
    expect(lastDayWords({ lastDay: opensUntil, opensUntil })).toBe("1 December 2026");
  });

  it("opens the page on what its address asks for, and on whom to call else", () => {
    expect(linksViewOf("failed")).toBe("failed");
    expect(linksViewOf("nothing")).toBe("calls");
    expect(linksViewOf(undefined)).toBe("calls");
    expect(guestLinksHref("w-1")).toEqual({
      pathname: "/guests/links",
      params: { wedding: "w-1" },
    });
    expect(guestLinksHref("w-1", "failed")).toMatchObject({ params: { show: "failed" } });
  });
});
