import { linkFixture } from "../guest-help/guest-help.test-utils";
import {
  guestLinksHref,
  lastDayWords,
  linkChip,
  linkName,
  linksViewOf,
  openedWords,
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
    expect(openedWords({ timesOpened: 1, lastOpenedAt }, NOW)).toBe("Opened once on 8 Nov");
    expect(openedWords({ timesOpened: 3, lastOpenedAt }, NOW)).toBe(
      "Opened 3 times, last on 8 Nov",
    );
  });

  it("says whether it opens, and until when", () => {
    const opensUntil = "2026-12-01";
    expect(linkChip({ state: "open", opensUntil }, NOW).label).toBe("Opens until 1 Dec");
    expect(linkChip({ state: "expired", opensUntil }, NOW).label).toBe("Ran out on 1 Dec");
    expect(linkChip({ state: "stopped", opensUntil }, NOW).label).toBe("Stopped");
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
