import { withTeamLook } from "@/navigation/team-look.fixtures";

import { staffMeFixture } from "../accounts/accounts.test-utils";
import { ADMIN_SECTIONS } from "./admin-sections";
import { settingsGroups } from "./settings-groups";

/** The pages that hang on no switch. */
const ALWAYS = ADMIN_SECTIONS.filter(({ feature }) => !feature);
const names = (groups: ReturnType<typeof settingsGroups>) => groups.map(({ label }) => label);

describe("settingsGroups", () => {
  it("is the one list there was without the team's new menu", () => {
    expect(settingsGroups(undefined, true)).toEqual([{ pages: ALWAYS }]);
    expect(settingsGroups(staffMeFixture(["SA"]), true)).toEqual([{ pages: ALWAYS }]);
    const withGuests = { ...staffMeFixture(["SA"]), features: ["weddings", "guests"] };
    expect(settingsGroups(withGuests, true)).toEqual([{ pages: ADMIN_SECTIONS }]);
  });

  it("has the menu's groups and names with it, and every page there was", () => {
    const groups = settingsGroups(withTeamLook({ roles: ["SA"] }), true);
    expect(names(groups)).toEqual(["You", "Your team", "How AMPM works", "Words", "Records"]);
    const pages = groups.flatMap((group) => group.pages);
    expect(pages.map(({ href }) => href)).toEqual(
      expect.arrayContaining(ALWAYS.map(({ href }) => href)),
    );
    expect(pages).toHaveLength(ALWAYS.length + 2);
    expect(pages.map(({ label }) => label)).toContain("Message texts");
    expect(pages.every(({ subtitle }) => subtitle.length > 0)).toBe(true);
  });

  it("has the page about guests' details once the guest list is on (D-394)", () => {
    const labels = (hasGuests: boolean) =>
      settingsGroups(withTeamLook({ roles: ["SA"] }, { hasGuests }), true)
        .find(({ label }) => label === "Records")
        ?.pages.map(({ label }) => label);
    expect(labels(false)).not.toContain("Guests’ details");
    expect(labels(true)).toContain("Guests’ details");
  });

  it("leaves the person's own pages to a phone's Menu", () => {
    const groups = settingsGroups(withTeamLook({ roles: ["SA"] }), false);
    expect(names(groups)).toEqual(["Your team", "How AMPM works", "Words", "Records"]);
  });
});
