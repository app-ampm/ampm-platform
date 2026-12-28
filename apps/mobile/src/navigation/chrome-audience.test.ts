import { chromeAudience, homeInstead, isAudienceRoute, routeAudience } from "./chrome-audience";

describe("chromeAudience", () => {
  it("draws the staff rail on the workspace's areas and their detail screens", () => {
    expect(chromeAudience("/leads", "staff")).toBe("staff");
    expect(chromeAudience("/leads/018f0000-0000-7000-8000-0000000000a1", "staff")).toBe("staff");
    expect(chromeAudience("/enquiries/abc", "staff")).toBe("staff");
    expect(chromeAudience("/tasks", "staff")).toBe("staff");
    expect(chromeAudience("/account", "staff")).toBe("staff");
  });

  it("draws the client navigation on the portal, hotels and the account", () => {
    expect(chromeAudience("/portal", "client")).toBe("client");
    expect(chromeAudience("/portal/requests/new", "client")).toBe("client");
    expect(chromeAudience("/hotels/saved", "client")).toBe("client");
    expect(chromeAudience("/hotels/018f0000-0000-7000-8000-00000000beef", "demo")).toBe("client");
    expect(chromeAudience("/account", "client")).toBe("client");
  });

  it("draws nothing on the other audience's routes", () => {
    expect(chromeAudience("/portal", "staff")).toBeNull();
    expect(chromeAudience("/leads", "client")).toBeNull();
    expect(chromeAudience("/tasks", "client")).toBeNull();
  });

  it("draws nothing on sign-in, activation, the gallery or the entry redirect", () => {
    for (const path of ["/sign-in", "/activate", "/demo", "/gallery", "/"]) {
      expect(chromeAudience(path, "staff")).toBeNull();
      expect(chromeAudience(path, "client")).toBeNull();
    }
  });
});

describe("homeInstead (D-266)", () => {
  it("takes each audience off the other's pages to its own home", () => {
    expect(homeInstead("/home", "client")).toBe("/portal");
    expect(homeInstead("/leads/accounts", "demo")).toBe("/portal");
    expect(homeInstead("/portal/plan", "staff")).toBe("/home");
    expect(homeInstead("/hotels/saved", "staff")).toBe("/home");
  });

  it("takes a demo home from the pages only an account has", () => {
    for (const path of [
      "/portal/plan",
      "/portal/chat/new",
      "/portal/wedding/details",
      "/portal/approvals",
      "/portal/wedding/requests/new",
      "/portal/wedding/budget/line-1",
      "/portal/wedding/payments/milestone-1",
    ])
      expect(homeInstead(path, "demo")).toBe("/portal");
    expect(homeInstead("/portal/plan", "client")).toBeNull();
  });

  it("leaves people where they are on their own pages and on everyone's", () => {
    for (const path of ["/portal", "/portal/wedding", "/portal/requests", "/hotels/saved"])
      expect(homeInstead(path, "demo")).toBeNull();
    for (const path of ["/home", "/admin/audit", "/leads"])
      expect(homeInstead(path, "staff")).toBeNull();
    for (const path of ["/account", "/sign-in", "/gallery", "/"]) {
      expect(homeInstead(path, "staff")).toBeNull();
      expect(homeInstead(path, "client")).toBeNull();
    }
  });
});

describe("isAudienceRoute", () => {
  it("holds for the workspace's and the portal's routes and the screens under them", () => {
    const routes = ["/leads", "/enquiries/abc", "/tasks", "/portal/requests/new", "/hotels/saved"];
    for (const path of [...routes, "/account"]) expect(isAudienceRoute(path)).toBe(true);
  });

  it("fails for sign-in, activation, the gallery, the entry redirect and a look-alike path", () => {
    // Activation is reached signed out from an email link, so the chrome never asks /me there.
    for (const path of ["/sign-in", "/activate", "/gallery", "/", "/leadership"]) {
      expect(isAudienceRoute(path)).toBe(false);
    }
  });
});

describe("routeAudience", () => {
  it("names the audience whose routes alone hold the path", () => {
    expect(routeAudience("/leads/018f0000-0000-7000-8000-0000000000a1")).toBe("staff");
    expect(routeAudience("/hotels-admin/import")).toBe("staff");
    expect(routeAudience("/portal/requests/new")).toBe("client");
    expect(routeAudience("/hotels/saved")).toBe("client");
  });

  it("names none where both audiences meet, or on a route of neither", () => {
    for (const path of ["/account", "/sign-in", "/gallery", "/", "/leadership"]) {
      expect(routeAudience(path)).toBeNull();
    }
  });
});
