import { noteAddress, returnAddress, signInAndReturn } from "./return-address";

/* Where a person goes back to once they have signed in again (D-466). */

describe("returnAddress", () => {
  it.each(["/portal/requests/018f?tab=hotels", "/weddings/018f/guests", "/account"])(
    "is a page of the team's or the portal's: %s",
    (address) => expect(returnAddress(address)).toBe(address),
  );

  it.each([
    "https://elsewhere.example/portal",
    "//elsewhere.example/portal",
    "/\\elsewhere.example/portal",
    "javascript:alert(1)",
    "portal",
    "/sign-in?to=%2Fsign-in",
    "/activate#token=1",
    "/gallery",
    "/",
    "/home",
    ["/portal/plan"],
    undefined,
  ])("is none for %s", (address) => expect(returnAddress(address)).toBeNull());
});

describe("signInAndReturn", () => {
  it("carries the page in front, with what it was filtered by", () => {
    noteAddress("/leads?stage=new");
    expect(signInAndReturn()).toEqual({ pathname: "/sign-in", params: { to: "/leads?stage=new" } });
  });

  it("carries nothing from a home, which sign-in opens by itself", () => {
    noteAddress("/portal");
    expect(signInAndReturn()).toBe("/sign-in");
  });
});
