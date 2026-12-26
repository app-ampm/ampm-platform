import type { MeResponse, StaffRoleCode } from "@ampm/core";

import { staffMeFixture } from "@/features/accounts/accounts.test-utils";

import { staffAreasFor } from "./staff-areas";

/** A role's Finance, with these switches on. */
function financeOf(role: StaffRoleCode, features: readonly string[]) {
  const me: MeResponse = { ...staffMeFixture([role]), features: [...features] };
  const area = staffAreasFor(me).find(({ key }) => key === "finance");
  return area && { href: area.href, pages: area.pages?.map(({ label }) => label) };
}

describe("Finance in the menu", () => {
  it("has the weddings' payments and the reports once weddings are on (D-325, D-342, D-343)", () => {
    expect(financeOf("FA", ["weddings"])).toEqual({
      href: "/finance",
      pages: [
        "Payments",
        "Wedding payments",
        "Check against the bank",
        "Reports",
        "For the accountant",
      ],
    });
    expect(financeOf("FA", [])?.pages).toEqual(["Payments", "Check against the bank"]);
  });

  it.each<[StaffRoleCode, string, string[]]>([
    ["PM", "/finance/weddings", ["Wedding payments", "Reports"]],
    ["VC", "/finance/reports", ["Reports"]],
    ["HT", "/finance/reports", ["Reports"]],
  ])("opens for %s on the first page that weddings brought (D-342)", (role, href, pages) => {
    expect(financeOf(role, ["weddings"])).toEqual({ href, pages });
    expect(financeOf(role, [])).toBeUndefined();
  });

  it("brings Reports to Hospitality once the wedding day is on, for how functions are run (D-430)", () => {
    const opened = { href: "/finance/reports", pages: ["Reports"] };
    expect(financeOf("HL", ["weddings", "wedding_day"])).toEqual(opened);
    expect(financeOf("HL", ["weddings"])).toBeUndefined();
  });

  it("stays closed to a role with no report, weddings or not (D-342)", () => {
    expect(financeOf("CD", ["weddings"])).toBeUndefined();
    expect(financeOf("CD", [])).toBeUndefined();
  });
});
