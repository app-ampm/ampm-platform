import { GUESTS_FEATURE, type MeResponse } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { isKeptList } from "./kept-lists";
import { keptOwnPartsFor, keptOwnPath, keptOwnUnder, ownFunctionPath } from "./kept-own-paths";
import { isAWedding, weddingOf } from "./kept-paths";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const FUNCTION = "0192f3a0-7d3e-7b1a-9c2f-0000000000c1";
const base = keptOwnPath(ID, "");
const me = (...features: readonly string[]): MeResponse =>
  ({ principal: { type: "client" }, features }) as unknown as MeResponse;

describe("what of a wedding its own family's phone keeps (D-417)", () => {
  it("is the wedding, its functions and what happens at each, its files and how many come", () => {
    for (const part of ["", "/functions", "/files", "/guests", "/travel", "/rooms"] as const) {
      expect(weddingOf(keptOwnPath(ID, part), null)).toBe(ID);
    }
    expect(weddingOf(ownFunctionPath(ID, FUNCTION), null)).toBe(ID);
    expect(isKeptList("/projects/weddings")).toBe(true);
  });

  it("is never what it costs, what they are asked, what is designed, or who is in a household", () => {
    const others = ["/budget", "/payments", "/designs", "/vendors", "/menus", "/incidents"];
    const under = ["/guests/households?limit=10", `/files/${FUNCTION}/link`, "/programme/link"];
    for (const other of [...others, ...under]) expect(weddingOf(`${base}${other}`, 1)).toBeNull();
    for (const path of ["/client-approvals?state=waiting", "/client-requests", "/chat"]) {
      expect(weddingOf(path, null)).toBeNull();
    }
  });

  it("asks for guests only while they are switched on", () => {
    expect(keptOwnPartsFor(me())).toEqual(["", "/functions", "/files"]);
    expect(keptOwnPartsFor(me(GUESTS_FEATURE))).toContain("/guests");
    expect(keptOwnUnder(ID, me())).toEqual([
      base,
      `${base}/functions`,
      `${base}/functions/*`,
      `${base}/files`,
    ]);
  });

  it("knows a wedding's own address from what is under it, the team's and the family's", () => {
    expect(isAWedding(base)).toBe(true);
    expect(isAWedding(`/projects-admin/weddings/${ID}`)).toBe(true);
    expect(isAWedding(`${base}/files`)).toBe(false);
    expect(isAWedding("/projects/weddings")).toBe(false);
  });
});
