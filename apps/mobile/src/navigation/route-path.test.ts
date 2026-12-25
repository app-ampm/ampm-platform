import { routePath } from "./route-path";

describe("the path of a page of the phone's stack", () => {
  it.each([
    ["index", undefined, "/"],
    ["leads/index", undefined, "/leads"],
    ["leads/accounts/index", {}, "/leads/accounts"],
    ["weddings/[projectId]/index", { projectId: "018f" }, "/weddings/018f"],
    ["weddings/[projectId]/designs/index", { projectId: "018f" }, "/weddings/018f/designs"],
    [
      "weddings/[projectId]/designs/[designId]",
      { projectId: "018f", designId: "7" },
      "/weddings/018f/designs/7",
    ],
    ["+not-found", undefined, "/+not-found"],
  ])("of %s with %o", (name, params, path) => {
    expect(routePath(name, params)).toBe(path);
  });

  it("keeps the name of what it was not told", () => {
    expect(routePath("weddings/[projectId]/index")).toBe("/weddings/[projectId]");
  });
});
