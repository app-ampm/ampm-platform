import { withTeamLook } from "@/navigation/team-look.fixtures";

import { staffMeFixture } from "../accounts/accounts.test-utils";
import { ADMIN_SECTIONS } from "./admin-sections";
import { settingsGroups } from "./settings-groups";

const names = (groups: ReturnType<typeof settingsGroups>) => groups.map(({ label }) => label);

describe("settingsGroups", () => {
  it("is the one list there was without the team's new menu", () => {
    expect(settingsGroups(undefined, true)).toEqual([{ pages: ADMIN_SECTIONS }]);
    expect(settingsGroups(staffMeFixture(["SA"]), true)).toEqual([{ pages: ADMIN_SECTIONS }]);
  });

  it("has the menu's groups and names with it, and every page there was", () => {
    const groups = settingsGroups(withTeamLook({ roles: ["SA"] }), true);
    expect(names(groups)).toEqual(["You", "Your team", "How AMPM works", "Words", "Records"]);
    const pages = groups.flatMap((group) => group.pages);
    expect(pages.map(({ href }) => href)).toEqual(
      expect.arrayContaining(ADMIN_SECTIONS.map(({ href }) => href)),
    );
    expect(pages).toHaveLength(ADMIN_SECTIONS.length + 2);
    expect(pages.map(({ label }) => label)).toContain("Message texts");
    expect(pages.every(({ subtitle }) => subtitle.length > 0)).toBe(true);
  });

  it("leaves the person's own pages to a phone's Menu", () => {
    const groups = settingsGroups(withTeamLook({ roles: ["SA"] }), false);
    expect(names(groups)).toEqual(["Your team", "How AMPM works", "Words", "Records"]);
  });
});
