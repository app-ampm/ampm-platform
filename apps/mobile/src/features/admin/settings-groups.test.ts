import { withTeamLook } from "@/navigation/team-look.fixtures";

import { staffMeFixture } from "../accounts/accounts.test-utils";
import { ADMIN_SECTIONS } from "./admin-sections";
import { settingsGroups } from "./settings-groups";

/** The pages that hang on no switch. */
const ALWAYS = ADMIN_SECTIONS.filter(({ feature }) => !feature);
const DEVELOPER = ALWAYS.filter(({ key }) => key === "developer");
const REST = ALWAYS.filter(({ key }) => key !== "developer");
const APART = { label: "For the developer", pages: DEVELOPER, isApart: true };
const names = (groups: ReturnType<typeof settingsGroups>) => groups.map(({ label }) => label);

const PLATFORM = ["Your team", "How AMPM works", "Words", "Records", "For the developer"];

describe("settingsGroups", () => {
  it("has the developer's page last and apart, where nobody opens it by mistake (D-440)", () => {
    const groups = settingsGroups(withTeamLook({ roles: ["SA"] }), true);
    expect(groups.at(-1)).toMatchObject({ isApart: true, pages: [{ key: "developer" }] });
    expect(groups.filter(({ isApart }) => isApart)).toHaveLength(1);
  });

  it("is the one list there was without the team's new menu, and the developer's page apart", () => {
    expect(settingsGroups(undefined, true)).toEqual([{ pages: REST }, APART]);
    expect(settingsGroups(staffMeFixture(["SA"]), true)).toEqual([{ pages: REST }, APART]);
    const withGuests = { ...staffMeFixture(["SA"]), features: ["weddings", "guests"] };
    const all = ADMIN_SECTIONS.filter(({ key }) => key !== "developer");
    expect(settingsGroups(withGuests, true)).toEqual([{ pages: all }, APART]);
  });

  it("has the menu's groups and names with it, and every page there was", () => {
    const groups = settingsGroups(withTeamLook({ roles: ["SA"] }), true);
    expect(names(groups)).toEqual(["You", ...PLATFORM]);
    const pages = groups.flatMap((group) => group.pages);
    expect(pages.map(({ href }) => href)).toEqual(
      expect.arrayContaining(ALWAYS.map(({ href }) => href)),
    );
    // Theirs too: the account, the notices and Help.
    expect(pages).toHaveLength(ALWAYS.length + 3);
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
    expect(names(groups)).toEqual(PLATFORM);
  });
});
