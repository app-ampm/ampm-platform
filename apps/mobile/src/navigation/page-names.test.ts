import { getMockContext } from "expo-router/testing-library";

import { pageName, pageTitle } from "./page-names";

/** Every page under src/app, by the segments expo-router gives it: `["leads", "[id]"]`. */
const PAGES = getMockContext("src/app")
  .keys()
  .filter((file: string) => file.endsWith(".tsx") && !file.endsWith("_layout.tsx"))
  .map((file: string) =>
    file
      .replace(/^\.\/|\.tsx$/g, "")
      .split("/")
      .filter((segment) => segment !== "index"),
  );

describe("pageName", () => {
  it("knows every page of the app, so no tab is left saying AMPM alone", () => {
    expect(PAGES.length).toBeGreaterThan(60);
    const nameless = PAGES.filter((segments: string[]) => pageName(segments) === undefined);
    // The first page only decides where to go.
    expect(nameless).toEqual([[]]);
  });

  it("calls a page what the menu calls it", () => {
    expect(pageName(["enquiries"])).toBe("Hotel requests");
    expect(pageName(["finance", "reconciliation"])).toBe("Check against the bank");
    expect(pageName(["portal", "requests"])).toBe("Enquiries");
    expect(pageName(["home", "calendar"])).toBe("Calendar");
  });

  it("keeps the team's home by the area's name, which the menu lists as Today", () => {
    expect(pageName(["home"])).toBe("Home");
  });

  it("calls it what the team's new menu calls it, for whoever has that", () => {
    expect(pageName(["finance", "weddings"], true)).toBe("Wedding payments");
    expect(pageName(["admin", "notification-templates"], true)).toBe("Message texts");
    expect(pageName(["home"], true)).toBe("Home");
    // A page it does not list, and the portal's, keep their names.
    expect(pageName(["leads", "[id]"], true)).toBe("Lead");
    expect(pageName(["portal", "requests"], true)).toBe("Enquiries");
  });

  it("says what kind of page a record's is, never whose", () => {
    expect(pageName(["leads", "accounts", "[accountId]"])).toBe("Client account");
    expect(pageName(["enquiries", "[id]"])).toBe("Hotel request");
  });
});

describe("pageTitle", () => {
  it("puts the page first, where a narrow tab still shows it", () => {
    expect(pageTitle(["enquiries"])).toBe("Hotel requests, AMPM");
    expect(pageTitle([])).toBe("AMPM");
    // Already named: not "Ask AMPM, AMPM".
    expect(pageTitle(["portal", "chat", "new"])).toBe("Ask AMPM");
  });
});
