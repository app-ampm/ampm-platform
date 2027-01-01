import { settingsGroups } from "@/features/admin/settings-groups";
import type { MeResponse } from "@ampm/core";

import { ADMIN_CONSOLE } from "./staff-area-list";
import { RECORDED_ROLES } from "./staff-menu-record.fixtures";
import { phonePlacesFor, placeHref, staffPlacesFor } from "./staff-places";
import { WINDOWS, withTeamLook } from "./team-look.fixtures";
import { placeLink, teamMenuAt } from "./team-menu";
import type { WindowClass } from "./use-window-class";

const at = (me: MeResponse, path: string, window: WindowClass, isListHidden = false) =>
  teamMenuAt(me, path, { window, isListHidden });

const labels = (pages: readonly { readonly label: string }[]) => pages.map(({ label }) => label);

/** Every page a landing page leads to: itself, those the menu shows with it, and its own buttons. */
function pagesFrom(me: MeResponse, path: string, window: WindowClass): string[] {
  if (path === ADMIN_CONSOLE) {
    return settingsGroups(me, window.isWide).flatMap(({ pages }) => pages.map(({ href }) => href));
  }
  const { place, pages } = at(me, path, window);
  const buttons = place?.pages.filter(({ isAction }) => isAction === true) ?? [];
  return [path, ...pages, ...buttons].map((page) => (typeof page === "string" ? page : page.href));
}

const ADMIN = withTeamLook({ roles: ["SA"] });
const MANAGER = withTeamLook({ roles: ["PM"] });

describe("no page out of reach", () => {
  const people = RECORDED_ROLES.flatMap((recorded) => [
    { who: recorded.who, weddings: "on", me: withTeamLook(recorded) },
    { who: recorded.who, weddings: "off", me: withTeamLook(recorded, { hasWeddings: false }) },
    {
      who: recorded.who,
      weddings: "and guests on",
      me: withTeamLook(recorded, { hasGuests: true }),
    },
  ]);

  it.each(people)("leaves $who two presses from each page, weddings $weddings", ({ me }) => {
    const all = staffPlacesFor(me).flatMap(({ pages }) => pages.map(({ href }) => href));
    for (const window of [
      WINDOWS.tablet,
      WINDOWS.laptop,
      WINDOWS.wideLaptop,
      WINDOWS.desktop,
    ] as const) {
      const reached = staffPlacesFor(me).flatMap((place) =>
        pagesFrom(me, String(placeLink(me, place, window)), window),
      );
      expect([...new Set(reached)].sort()).toEqual([...all].sort());
    }
  });

  it.each(people)("leaves $who no page out on a phone, weddings $weddings", ({ me }) => {
    const all = staffPlacesFor(me).flatMap(({ pages }) => pages.map(({ href }) => href));
    const { tabs, inMenu } = phonePlacesFor(me);
    const doors = [...tabs.map(({ href }) => href), ...inMenu.map(placeHref), ADMIN_CONSOLE];
    const reached = new Set([
      ...doors.flatMap((door) => pagesFrom(me, String(door), WINDOWS.phone)),
      // The Menu's own rows: the person's account is the Menu itself.
      "/account",
      "/account/notifications",
      "/help",
    ]);
    expect(all.filter((page) => !reached.has(page))).toEqual([]);
  });
});

describe("the list of pages, from 1280", () => {
  it("stands beside the places, on a record too, with the page it is under open", () => {
    const menu = at(ADMIN, "/leads/accounts/7", WINDOWS.desktop);
    expect(menu).toMatchObject({ shape: "list", page: "/leads/accounts", isListed: true });
    expect(labels(menu.pages)).toEqual(["Leads", "Client accounts", "Where leads come from"]);
  });

  it("is a row on the enquiries and the chats, which have a list of their own", () => {
    expect(at(ADMIN, "/enquiries", WINDOWS.desktop).shape).toBe("row");
    expect(at(ADMIN, "/chat/7", WINDOWS.desktop).shape).toBe("row");
    expect(at(ADMIN, "/weddings/requests", WINDOWS.desktop).shape).toBe("list");
  });

  it("is a row wherever it stood once it is put away, so the way to bring it back is there too", () => {
    for (const [path, page] of [
      ["/leads", "/leads"],
      ["/leads/7", "/leads"],
      ["/weddings", "/weddings"],
      ["/admin/users", "/admin/users"],
    ] as const) {
      const [away, out] = [true, false].map((isAway) => at(ADMIN, path, WINDOWS.desktop, isAway));
      expect(out).toMatchObject({ shape: "list", page });
      expect(away).toEqual({ ...out, shape: "row" });
    }
  });

  it("is not there for a place with one page, which its name down the left lists", () => {
    const alone = withTeamLook({ roles: ["VC"] });
    const menu = at(alone, "/finance/reports", WINDOWS.desktop);
    expect(menu).toMatchObject({ shape: "none", isListed: true });
    expect(menu.place?.label).toBe("Reports");
  });
});

describe("a page of a place their roles leave out", () => {
  it("stands in the place they came to it from, so the menu still says where they are", () => {
    const sales = withTeamLook({ roles: ["SM"] });
    expect(staffPlacesFor(sales).map(({ key }) => key)).not.toContain("hotels");
    const menu = at(sales, "/leads/saved-hotels", WINDOWS.laptop);
    expect(menu.place?.label).toBe("Clients");
    expect(at(ADMIN, "/leads/saved-hotels", WINDOWS.laptop).place?.label).toBe("Hotels");
  });
});

describe("the row of pages, narrower", () => {
  it.each(["tablet", "laptop", "wideLaptop", "phone"] as const)("is over a page, %s", (name) => {
    const menu = at(ADMIN, "/hotels-admin/destinations", WINDOWS[name]);
    expect(menu).toMatchObject({ shape: "row", isListed: true });
  });

  it("leaves a record the window, but for one beside its own list", () => {
    expect(at(ADMIN, "/hotels-admin/7", WINDOWS.laptop)).toMatchObject({
      shape: "none",
      isListed: false,
    });
    expect(at(ADMIN, "/enquiries/7", WINDOWS.laptop).shape).toBe("row");
    expect(at(ADMIN, "/enquiries/7", WINDOWS.tablet).shape).toBe("none");
    expect(at(ADMIN, "/enquiries/7", WINDOWS.phone).shape).toBe("none");
  });

  it("leaves out what is a button on the first page", () => {
    expect(at(ADMIN, "/weddings", WINDOWS.laptop).shape).toBe("none");
    expect(labels(at(ADMIN, "/weddings", WINDOWS.desktop).pages)).toEqual([
      "All weddings",
      "Start a wedding",
    ]);
  });

  it("leaves out, on a phone, a page with a tab of its own", () => {
    expect(labels(at(MANAGER, "/home", WINDOWS.phone).pages)).toEqual(["Today", "Calendar"]);
    expect(at(MANAGER, "/tasks", WINDOWS.phone).shape).toBe("none");
    expect(labels(at(MANAGER, "/home", WINDOWS.tablet).pages)).toEqual([
      "Today",
      "Calendar",
      "Tasks",
    ]);
  });
});

describe("a wedding's own pages", () => {
  const BUDGET = { projectId: "7", section: "budget", on: "page" };

  it("take the list from 1280, and the row once it is put away", () => {
    expect(at(ADMIN, "/weddings/7/budget", WINDOWS.desktop)).toMatchObject({
      shape: "list",
      wedding: BUDGET,
      isListed: true,
    });
    // The row has no way back to all the weddings, so the page keeps its arrow.
    expect(at(ADMIN, "/weddings/7/budget", WINDOWS.desktop, true)).toMatchObject({
      shape: "row",
      wedding: BUDGET,
      isListed: false,
    });
  });

  it.each(RECORDED_ROLES.filter(({ on }) => on.menu.weddings))(
    "are there for $who, who may have one page of the weddings",
    (recorded) => {
      const me = withTeamLook(recorded);
      expect(at(me, "/weddings/7", WINDOWS.desktop).shape).toBe("list");
      expect(at(me, "/weddings/7", WINDOWS.tablet).shape).toBe("row");
      expect(at(me, "/weddings/7/files", WINDOWS.phone).shape).toBe("row");
    },
  );

  it.each([
    ["/weddings/7", "row", "none"],
    ["/weddings/7/designs", "row", "row"],
    ["/weddings/7/designs/9", "row", "none"],
    ["/weddings/7/bills/9", "row", "none"],
    ["/weddings/7/edit", "none", "none"],
  ] as const)("on %s are %s on a tablet and %s on a phone", (path, tablet, phone) => {
    expect(at(ADMIN, path, WINDOWS.tablet).shape).toBe(tablet);
    expect(at(ADMIN, path, WINDOWS.laptop).shape).toBe(tablet);
    expect(at(ADMIN, path, WINDOWS.phone).shape).toBe(phone);
  });

  it("keep the arrow back on what is under a page", () => {
    for (const path of ["/weddings/7/contracts/9", "/weddings/7/edit"]) {
      expect(at(ADMIN, path, WINDOWS.desktop)).toMatchObject({ shape: "list", isListed: false });
    }
  });

  it("are nowhere else, nor for anyone who has no weddings", () => {
    for (const path of ["/weddings", "/weddings/new", "/weddings/requests", "/leads"]) {
      expect(at(ADMIN, path, WINDOWS.desktop).wedding).toBeNull();
    }
    const off = withTeamLook({ roles: ["SA"] }, { hasWeddings: false });
    expect(at(off, "/weddings/7", WINDOWS.desktop)).toMatchObject({ shape: "none", wedding: null });
  });
});

describe("the settings", () => {
  const settings = (me: MeResponse) => {
    const place = staffPlacesFor(me).find(({ key }) => key === "settings");
    if (!place) throw new Error("everyone has settings");
    return place;
  };

  it("are chosen on their own page where the menu has no room to list an admin's", () => {
    expect(placeLink(ADMIN, settings(ADMIN), WINDOWS.laptop)).toBe("/admin");
    expect(at(ADMIN, "/admin/users", WINDOWS.laptop)).toMatchObject({
      shape: "none",
      isListed: false,
    });
    expect(placeLink(ADMIN, settings(ADMIN), WINDOWS.desktop)).toBe("/account");
  });

  it("are a row of three for anyone else", () => {
    expect(placeLink(MANAGER, settings(MANAGER), WINDOWS.laptop)).toBe("/account");
    expect(labels(at(MANAGER, "/account", WINDOWS.laptop).pages)).toEqual([
      "Your account",
      "Notifications",
      "Help",
    ]);
  });
});
