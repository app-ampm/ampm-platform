import { WEDDING_SECTIONS, weddingHere } from "./wedding-here";
import { WEDDING_PAGES } from "./wedding-pages";

describe("where a path is in a wedding", () => {
  it.each(WEDDING_PAGES.map((page) => [page.value, page] as const))(
    "knows the page of %s by the address it opens",
    (section, page) => {
      const href = page.hrefOf("018f");
      if (typeof href === "string") throw new Error("a wedding's address holds its id");
      const path = href.pathname.replace("[projectId]", "018f");
      expect(weddingHere(path)).toEqual({ projectId: "018f", section, on: "page" });
    },
  );

  it("leaves out none of them", () => {
    expect(WEDDING_PAGES.map(({ value }) => value)).toEqual([...WEDDING_SECTIONS]);
  });

  it.each([
    ["/weddings/018f/functions/7", "functions"],
    ["/weddings/018f/designs/7", "designs"],
    ["/weddings/018f/vendors/7", "vendors"],
    ["/weddings/018f/budget/7", "budget"],
    ["/weddings/018f/invitations/7", "invitations"],
    ["/weddings/018f/menus/7", "menus"],
    ["/weddings/018f/contracts/7", "contracts"],
    ["/weddings/018f/payments/7", "payments"],
    ["/weddings/018f/bills/7", "payments"],
  ])("puts %s under its page", (path, section) => {
    expect(weddingHere(path)).toEqual({ projectId: "018f", section, on: "record" });
  });

  it("knows the form that changes the wedding", () => {
    expect(weddingHere("/weddings/018f/edit")).toEqual({
      projectId: "018f",
      section: "overview",
      on: "form",
    });
  });

  it.each([
    "/weddings",
    "/weddings/new",
    "/weddings/requests",
    "/weddings/requests/7",
    "/weddings/018f/nowhere",
    "/finance/weddings",
    "/portal/wedding/budget",
    "/",
  ])("is in none on %s", (path) => {
    expect(weddingHere(path)).toBeNull();
  });
});
