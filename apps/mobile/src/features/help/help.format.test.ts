import type { MeResponse } from "@ampm/core";

import { RECORDED_ROLES } from "@/navigation/staff-menu-record.fixtures";
import { STAFF_PLACES } from "@/navigation/staff-place-list";
import { STAFF_ROUTES } from "@/navigation/staff-routes";
import { withTeamLook } from "@/navigation/team-look.fixtures";

import { staffMeFixture } from "../accounts/accounts.test-utils";
import { firstTasksFor, helpPlacesFor, missingAreas, welcomeFor } from "./help.format";
import { PAGE_LINES } from "./page-lines";

const names = (me: MeResponse) => helpPlacesFor(me).map(({ label }) => label);

describe("the line of each page (D-476)", () => {
  it("is there for every page a menu lists, and for no other", () => {
    const listed = new Set([
      ...STAFF_PLACES.flatMap(({ pages }) => pages.map(({ href }) => String(href))),
      ...STAFF_ROUTES.filter((route) => route !== "/admin"),
    ]);
    expect([...PAGE_LINES.keys()].sort()).toEqual([...listed].sort());
  });

  it("is one short sentence without its full stop", () => {
    for (const line of PAGE_LINES.values()) {
      expect(line).toMatch(/^[A-Z].*[^.]$/);
      expect(line.length).toBeLessThan(90);
    }
  });
});

describe("what somebody starts with", () => {
  it.each([
    ["SA", "/admin/users"],
    ["SM", "/leads"],
    ["HT", "/hotels-admin/verifications"],
    ["PM", "/weddings"],
    ["CD", "/weddings"],
    ["VC", "/vendors"],
    ["RG", "/guests"],
    ["HL", "/guests/rooms"],
    ["FA", "/finance/weddings"],
  ] as const)("is a page of the role's own, for %s", (role, href) => {
    const me = withTeamLook({ roles: [role] }, { hasGuests: true });
    expect(firstTasksFor(me).map((task) => task.href)).toEqual([href]);
  });

  it("is a page they can open, whatever is switched on", () => {
    for (const { roles, customCapabilities } of RECORDED_ROLES) {
      for (const hasWeddings of [true, false]) {
        for (const me of [
          withTeamLook({ roles, customCapabilities }, { hasWeddings }),
          {
            ...staffMeFixture([...roles]),
            customCapabilities: [...(customCapabilities ?? [])],
            features: hasWeddings ? ["weddings"] : [],
          },
        ] as MeResponse[]) {
          const pages = helpPlacesFor(me).flatMap((place) => place.pages.map((page) => page.href));
          for (const { href } of firstTasksFor(me)) expect(pages).toContain(href);
        }
      }
    }
  });

  it("is the first of their work where their role has nothing of its own there yet", () => {
    const me = withTeamLook({ roles: ["RG"] }, { hasWeddings: false });
    expect(firstTasksFor(me)).toEqual([
      { ...firstTasksFor(me)[0], title: "Start with Inbox", href: "/chat", button: "Open Inbox" },
    ]);
  });

  it("has one of each role, and one page once", () => {
    const both = withTeamLook({ roles: ["SM", "HT"] });
    expect(firstTasksFor(both).map(({ href }) => href)).toEqual([
      "/leads",
      "/hotels-admin/verifications",
    ]);
    expect(firstTasksFor(withTeamLook({ roles: ["PM", "CD"] }))).toHaveLength(1);
  });
});

describe("the welcome", () => {
  const isNew = (me: MeResponse): MeResponse => ({ ...me, needsWelcome: true });

  it("names the role, the places of its work and one thing to start with", () => {
    const welcome = welcomeFor(isNew(withTeamLook({ roles: ["SM"] })));
    expect(welcome?.role).toBe("Your role is Sales / Relationship Manager.");
    expect(welcome?.places.map(({ label }) => label)).toEqual([
      ...["Inbox", "Clients", "Weddings", "Vendors", "Money"],
    ]);
    expect(welcome?.first.href).toBe("/leads");
  });

  it("names more than one role", () => {
    const welcome = welcomeFor(isNew(withTeamLook({ roles: ["SM", "HT"] })));
    expect(welcome?.role).toBe(
      "Your roles are Sales / Relationship Manager and Hotel / Destination Team.",
    );
  });

  it("is not there for who has put it away, a client, or someone still without a role", () => {
    expect(welcomeFor(withTeamLook({ roles: ["SM"] }))).toBeNull();
    expect(welcomeFor(undefined)).toBeNull();
    const roleless = withTeamLook({ roles: [] });
    expect(welcomeFor(isNew(roleless))).toBeNull();
    const client = { ...roleless, principal: { ...roleless.principal, type: "client" as const } };
    expect(welcomeFor(isNew(client))).toBeNull();
  });
});

describe("the pages Help goes through", () => {
  it("are the menu's own, in its order and by its names, in either look", () => {
    expect(names(withTeamLook({ roles: ["VC"] }))).toContain("Vendors");
    const old = helpPlacesFor(staffMeFixture(["SM"]));
    expect(old.map(({ label }) => label)).toEqual([
      ...[
        "Home",
        "Inbox",
        "Hotel requests",
        "Leads and clients",
        "Finance and reports",
        "Settings",
      ],
    ]);
    expect(old[1]?.pages).toEqual([{ label: "Inbox", href: "/chat" }]);
  });

  it("leave out what isn't part of the role, which has its own line", () => {
    const me = withTeamLook({ roles: ["HT"] });
    expect(names(me)).not.toContain("Vendors");
    expect(missingAreas(me)).toBe("Vendors isn’t part of your role.");
    expect(missingAreas(withTeamLook({ roles: ["SA"] }))).toBeNull();
  });
});
