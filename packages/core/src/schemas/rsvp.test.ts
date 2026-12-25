import { describe, expect, it } from "vitest";

import { errors } from "../errors";
import { guestLinkCreateRequest } from "./guest-links";
import { rsvpFindRequest, rsvpSessionToken } from "./rsvp";
import { rsvpSessionError, rsvpSessionRefusal, rsvpSessionRefusalOf } from "./rsvp-refusals";

const HOUSEHOLD = "0196a0b0-0000-7000-8000-00000000a001";
const find = { token: "rvl_x", name: "Asha Sen", phone: "98765 00001" };

describe("who a guest says they are", () => {
  it("is a name and one full number, as it is stored", () => {
    expect(rsvpFindRequest.parse(find)).toEqual({ ...find, phone: "+919876500001" });
    expect(rsvpFindRequest.parse({ ...find, phone: "+44 20 7946 0000" }).phone).toBe(
      "+442079460000",
    );
  });

  it.each([
    ["no name", { name: " " }, "name"],
    ["a name without a letter", { name: "👋 ..." }, "name"],
    ["half a number", { phone: "98765" }, "phone"],
    ["words for a number", { phone: "my husband's" }, "phone"],
    ["no link", { token: "" }, "token"],
  ])("is refused with %s", (_what, change, path) => {
    const read = rsvpFindRequest.safeParse({ ...find, ...change });
    expect(read.error?.issues.map((issue) => issue.path[0])).toEqual([path]);
  });

  it("names no household and nobody's id", () => {
    expect(rsvpFindRequest.safeParse({ ...find, householdId: HOUSEHOLD }).success).toBe(false);
  });
});

describe("a new link", () => {
  it("is for a household, a side or the whole wedding, and for nothing between", () => {
    const { parse, safeParse } = guestLinkCreateRequest;
    expect(parse({ scope: "wedding" })).toEqual({ scope: "wedding", lastDay: null });
    expect(parse({ scope: "side", side: "bride", lastDay: "2027-11-01" })).toBeTruthy();
    expect(parse({ scope: "household", householdId: HOUSEHOLD })).toBeTruthy();
    for (const body of [
      { scope: "side" },
      { scope: "side", side: "both" },
      { scope: "household" },
      { scope: "wedding", side: "bride" },
    ]) {
      expect(safeParse(body).success, JSON.stringify(body)).toBe(false);
    }
  });
});

describe("why a guest's session was refused", () => {
  it("is read back from the refusal, and from no other error", () => {
    for (const reason of rsvpSessionRefusal.options) {
      const error = rsvpSessionError(reason);
      expect([error.code, rsvpSessionRefusalOf(error)]).toEqual(["unauthenticated", reason]);
    }
    expect(rsvpSessionRefusalOf(errors.unauthenticated())).toBeNull();
    expect(rsvpSessionRefusalOf(errors.conflict("reason"))).toBeNull();
  });

  it("is of a token with the guests' own mark", () => {
    expect(rsvpSessionToken.safeParse(`rvs_${"a".repeat(43)}`).success).toBe(true);
    expect(rsvpSessionToken.safeParse(`hfs_${"a".repeat(43)}`).success).toBe(false);
  });
});
