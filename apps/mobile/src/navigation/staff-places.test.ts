import { GUESTS_FEATURE, TEAM_LOOK_FEATURE, WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";

import { INBOX, STAFF_AREAS } from "./staff-area-list";
import { RECORDED_ROLES, type RecordedRole } from "./staff-menu-record.fixtures";
import { STAFF_PLACES } from "./staff-place-list";
import {
  activePhoneTab,
  isOnOwnWeddings,
  otherStaffPlaces,
  phonePlacesFor,
  placeHere,
  staffPlacesFor,
} from "./staff-places";
import { hasTeamLook } from "./team-look";

type Signed = Pick<MeResponse, "principal" | "roles" | "customCapabilities" | "features">;

const ON = [WEDDINGS_FEATURE];

function signedInAs(
  { roles, customCapabilities = [] }: Pick<RecordedRole, "roles" | "customCapabilities">,
  features: string[] = [],
  type: MeResponse["principal"]["type"] = "staff",
): Signed {
  return {
    principal: {
      type,
      userId: "018f0000-0000-7000-8000-00000000cafe",
      name: "Test Person",
      email: "person@example.com",
      phone: null,
      status: "active",
      lastLoginAt: null,
    },
    roles: [...roles],
    customCapabilities: [...customCapabilities],
    features,
  };
}

const placeNames = (me: Signed) =>
  staffPlacesFor(me)
    .map(({ label }) => label)
    .join(", ");
const tabNames = (me: Signed) =>
  phonePlacesFor(me)
    .tabs.map(({ label }) => label)
    .join(", ");
const menuNames = (me: Signed) =>
  phonePlacesFor(me)
    .inMenu.map(({ label }) => label)
    .join(", ");
const pagesOf = (menu: RecordedRole["off"]["menu"]) =>
  Object.values(menu).flatMap((pages) => pages.split(" "));

/** The pages where somebody waits for AMPM. */
const WAITING_LISTS: readonly string[] = ["/chat", "/enquiries", "/weddings/requests"];

describe("every page of the old menu in the new places", () => {
  it("has one place for each page AMPM has, and no other page", () => {
    const old = STAFF_AREAS.flatMap(({ href, pages = [] }) =>
      pages.length > 0 ? pages.map((page) => page.href) : [href],
    );
    const placed = STAFF_PLACES.flatMap(({ pages }) => pages.map(({ href }) => href));
    // Everything is new: the Inbox's other pages in one list.
    expect([...placed].sort()).toEqual([...new Set([...old, INBOX])].sort());
  });

  it.each(RECORDED_ROLES)("keeps every page of $who, once each", (recorded) => {
    for (const [features, { menu }] of [
      [[], recorded.off],
      [ON, recorded.on],
    ] as const) {
      const placed = staffPlacesFor(signedInAs(recorded, [...features])).flatMap(({ pages }) =>
        pages.map(({ href }) => href),
      );
      expect(placed.filter((page) => page !== INBOX).sort()).toEqual([...pagesOf(menu)].sort());
      // One list of all who wait, for whoever has several.
      const lists = placed.filter((page) => WAITING_LISTS.includes(page));
      expect(placed.filter((page) => page === INBOX)).toHaveLength(lists.length > 1 ? 1 : 0);
    }
  });

  it("gives a client none, whatever is switched on", () => {
    const client = signedInAs({ roles: [] }, [...ON, TEAM_LOOK_FEATURE], "client");
    expect(staffPlacesFor(client)).toEqual([]);
    expect(hasTeamLook(client)).toBe(false);
  });
});

/** Each role's places, tabs and Menu, as the plan's section 2 has them. */
const PLAN = [
  // who, weddings, places, tabs, in Menu
  [
    "SA",
    "off",
    "Home, Inbox, Clients, Hotels, Money, Settings",
    "Home, Inbox, Clients, Hotels",
    "Money, Settings",
  ],
  ["SM", "off", "Home, Inbox, Clients, Money, Settings", "Home, Inbox, Clients, Money", "Settings"],
  [
    "HT",
    "off",
    "Home, Inbox, Clients, Hotels, Settings",
    "Home, Inbox, Hotels, Clients",
    "Settings",
  ],
  ["FA", "off", "Home, Inbox, Money, Settings", "Home, Inbox, Money", "Settings"],
  ["PM", "off", "Home, Inbox, Clients, Settings", "Home, Inbox, Clients", "Settings"],
  ["CD", "off", "Home, Inbox, Settings", "Home, Inbox", "Settings"],
  ["VC", "off", "Home, Inbox, Settings", "Home, Inbox", "Settings"],
  ["RG", "off", "Home, Inbox, Settings", "Home, Inbox", "Settings"],
  ["HL", "off", "Home, Inbox, Settings", "Home, Inbox", "Settings"],
  [
    "SA",
    "on",
    "Home, Inbox, Clients, Weddings, Hotels, Vendors, Money, Settings",
    "Home, Inbox, Clients, Weddings",
    "Hotels, Vendors, Money, Settings",
  ],
  [
    "SM",
    "on",
    "Home, Inbox, Clients, Weddings, Vendors, Money, Settings",
    "Home, Inbox, Clients, Weddings",
    "Vendors, Money, Settings",
  ],
  [
    "HT",
    "on",
    "Home, Inbox, Clients, Weddings, Hotels, Reports, Settings",
    "Home, Inbox, Hotels, Weddings",
    "Clients, Reports, Settings",
  ],
  [
    "FA",
    "on",
    "Home, Inbox, Weddings, Vendors, Money, Settings",
    "Home, Inbox, Money, Weddings",
    "Vendors, Settings",
  ],
  [
    "PM",
    "on",
    "Home, Inbox, Clients, Weddings, Vendors, Money, Settings",
    "Home, Weddings, Tasks, Inbox",
    "Clients, Vendors, Money, Settings",
  ],
  [
    "CD",
    "on",
    "Home, Inbox, Weddings, Vendors, Settings",
    "Home, Weddings, Tasks, Inbox",
    "Vendors, Settings",
  ],
  [
    "VC",
    "on",
    "Home, Inbox, Weddings, Vendors, Reports, Settings",
    "Home, Weddings, Vendors, Tasks",
    "Inbox, Reports, Settings",
  ],
  ["RG", "on", "Home, Inbox, Weddings, Settings", "Home, Weddings, Tasks, Inbox", "Settings"],
  [
    "HL",
    "on",
    "Home, Inbox, Weddings, Vendors, Settings",
    "Home, Weddings, Tasks, Inbox",
    "Vendors, Settings",
  ],
] as const;

describe("each role's places and tabs, as the plan has them", () => {
  it.each(PLAN)("gives %s, weddings %s: %s", (role, weddings, places, tabs, inMenu) => {
    const me = signedInAs({ roles: [role] }, weddings === "on" ? ON : []);
    expect(placeNames(me)).toBe(places);
    expect(tabNames(me)).toBe(tabs);
    expect(menuNames(me)).toBe(inMenu);
  });

  it.each([[[]], [ON]])("gives someone with no role yet Home and Settings (%j)", (features) => {
    const me = signedInAs({ roles: [] }, features);
    expect(placeNames(me)).toBe("Home, Settings");
    expect(tabNames(me)).toBe("Home");
  });

  it.each(RECORDED_ROLES)("leaves $who every place in a tab or in Menu", (recorded) => {
    for (const features of [[], ON]) {
      const me = signedInAs(recorded, features);
      const { tabs, inMenu } = phonePlacesFor(me);
      const reached = new Set<string>([...tabs, ...inMenu].map(({ key }) => key));
      expect(staffPlacesFor(me).filter(({ key }) => !reached.has(key))).toEqual([]);
      expect(tabs.length).toBeLessThanOrEqual(4);
    }
  });

  it("adds up two roles, and reads a role AMPM made itself by what it may do", () => {
    expect(tabNames(signedInAs({ roles: ["SM", "HT"] }))).toBe("Home, Inbox, Clients, Hotels");
    const custom = ["crm.leads.read:all", "consultancy.enquiries.read:all"];
    const assistant = signedInAs({ roles: [], customCapabilities: custom });
    expect(placeNames(assistant)).toBe("Home, Inbox, Clients, Settings");
  });

  it("names the places a role doesn't have, and none that is switched off", () => {
    const missing = (me: Signed) => otherStaffPlaces(me).map(({ label }) => label);
    expect(missing(signedInAs({ roles: ["PM"] }))).toEqual(["Hotels", "Money"]);
    expect(missing(signedInAs({ roles: ["HT"] }, ON))).toEqual(["Vendors"]);
    expect(missing(signedInAs({ roles: ["SA"] }, ON))).toEqual([]);
  });
});

describe("the guests' place, behind a switch of its own (D-357)", () => {
  const withGuests = [...ON, GUESTS_FEATURE];

  it("stands after Weddings for whoever reads guests, and for nobody else", () => {
    // Reports with them: how the guests answered is theirs to read (D-377).
    expect(placeNames(signedInAs({ roles: ["RG"] }, withGuests))).toBe(
      "Home, Inbox, Weddings, Guests, Reports, Settings",
    );
    for (const role of ["SA", "PM", "HL"] as const) {
      expect(placeNames(signedInAs({ roles: [role] }, withGuests))).toContain("Weddings, Guests");
    }
    for (const role of ["SM", "HT", "CD", "VC", "FA"] as const) {
      expect(placeNames(signedInAs({ roles: [role] }, withGuests))).not.toContain("Guests");
    }
  });

  it("is a tab for the RSVP team, whose work it is, and in Menu for the rest", () => {
    expect(tabNames(signedInAs({ roles: ["RG"] }, withGuests))).toBe(
      "Home, Weddings, Guests, Tasks",
    );
    for (const role of ["SA", "PM", "HL"] as const) {
      expect(menuNames(signedInAs({ roles: [role] }, withGuests))).toContain("Guests");
    }
  });
});

it("knows whose work is the weddings they are on", () => {
  const theirOwn = RECORDED_ROLES.filter((role) => isOnOwnWeddings(signedInAs(role, ON)));
  expect(theirOwn.map(({ roles }) => roles.join())).toEqual([
    "PM",
    "CD",
    "VC",
    "RG",
    "HL",
    "PM,CD",
  ]);
  // With the weddings switched off there are none to be on.
  expect(isOnOwnWeddings(signedInAs({ roles: ["PM"] }, []))).toBe(false);
});

describe("where a path is", () => {
  it.each([
    ["/home", "home", "/home"],
    ["/tasks/7", "home", "/tasks"],
    ["/chat/7", "inbox", "/chat"],
    ["/enquiries/7/proposal", "inbox", "/enquiries"],
    ["/weddings/requests/7", "inbox", "/weddings/requests"],
    ["/leads/7", "clients", "/leads"],
    ["/leads/accounts/7", "clients", "/leads/accounts"],
    ["/leads/funnel", "clients", "/leads/funnel"],
    ["/leads/subscriptions/7", "clients", "/leads"],
    ["/leads/saved-hotels", "hotels", "/leads/saved-hotels"],
    ["/weddings/7/requests", "weddings", "/weddings"],
    ["/guests/7/8/edit", "guests", "/guests"],
    ["/hotels-admin/7/rates", "hotels", "/hotels-admin"],
    ["/finance/reports/weddings", "money", "/finance/reports"],
    ["/admin", "settings", "/admin"],
    ["/account/notification-preferences", "settings", "/account"],
  ])("finds %s in %s", (path, place, page) => {
    expect(placeHere(path)).toEqual({ place, page });
  });

  it("finds none off the workspace", () => {
    expect(placeHere("/portal")).toBeNull();
    expect(placeHere("/sign-in")).toBeNull();
  });

  it("opens the tab of the place, Tasks where it is one, and Menu for the rest", () => {
    const manager = phonePlacesFor(signedInAs({ roles: ["PM"] }, ON)).tabs;
    expect(activePhoneTab("/tasks/7", manager)).toBe("tasks");
    expect(activePhoneTab("/home/calendar", manager)).toBe("home");
    expect(activePhoneTab("/finance/weddings", manager)).toBe("menu");
    const admin = phonePlacesFor(signedInAs({ roles: ["SA"] }, ON)).tabs;
    expect(activePhoneTab("/tasks", admin)).toBe("home");
    expect(activePhoneTab("/account", admin)).toBe("menu");
  });
});
