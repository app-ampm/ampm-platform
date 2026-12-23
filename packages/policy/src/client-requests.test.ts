import { clientRequestStatus } from "@ampm/core";
import { describe, expect, it } from "vitest";

import {
  canMoveRequest,
  canRequest,
  looksAfterRequest,
  requestReach,
  type RequestPeople,
} from "./client-requests";
import type { PolicyPrincipal } from "./engine";
import { weddingRequestTypes } from "./entitlements";
import type { StaffRole } from "./roles";
import { STATUS_MACHINES } from "./statuses";

const ME = "u-1";
const OTHER = "u-2";
const OURS = "p-ours";
const THEIRS = "p-theirs";

const staff = (role: StaffRole, projectIds: readonly string[] = [OURS]): PolicyPrincipal => ({
  type: "staff",
  userId: ME,
  roles: [role],
  projectIds,
});
const family = (userId: string, projectIds: readonly string[] = [OURS]): PolicyPrincipal => ({
  type: "client",
  userId,
  projectIds,
});

const request = (facts: Partial<RequestPeople> = {}): RequestPeople => ({
  projectId: OURS,
  isAboutHotel: false,
  kind: "question",
  requesterId: "c-1",
  assigneeId: OTHER,
  ...facts,
});

it("has the statuses the contract sends", () => {
  expect(STATUS_MACHINES["client_request"]?.statuses).toEqual(clientRequestStatus.options);
});

describe("who reaches a family's request (permission-matrix §5.9 line 256)", () => {
  it("gives Sales and Finance every one to read, and none to work on", () => {
    for (const role of ["SM", "FA"] as const) {
      expect(canRequest(staff(role, []), "read", request()), role).toBe(true);
      expect(canRequest(staff(role), "update", request()), role).toBe(false);
    }
  });

  it("gives the Hotel team those about a hotel, on any wedding, and no other", () => {
    const hotels = staff("HT", []);
    expect(canRequest(hotels, "update", request({ isAboutHotel: true }))).toBe(true);
    expect(canRequest(hotels, "read", request())).toBe(false);
    expect(requestReach(hotels, "read")).toEqual({
      all: false,
      aboutHotels: true,
      onTheirWeddings: false,
    });
  });

  it("gives a wedding's team its own, and only a Project Manager or a Super Admin decides", () => {
    for (const role of ["PM", "CD", "VC", "RG", "HL"] as const) {
      expect(canRequest(staff(role), "update", request()), role).toBe(true);
      expect(canRequest(staff(role), "read", request({ projectId: THEIRS })), role).toBe(false);
      expect(canRequest(staff(role), "approve", request()), role).toBe(role === "PM");
    }
    expect(canRequest(staff("SA", []), "approve", request())).toBe(true);
  });

  it("lets a Project Manager on theirs, and a Super Admin, write one down for a family (D-321)", () => {
    expect(canRequest(staff("PM"), "create", request())).toBe(true);
    expect(canRequest(staff("PM"), "create", request({ projectId: THEIRS }))).toBe(false);
    expect(canRequest(staff("SA", []), "create", request())).toBe(true);
    for (const role of ["SM", "HT", "CD", "VC", "RG", "HL", "FA"] as const) {
      expect(canRequest(staff(role), "create", request({ isAboutHotel: true })), role).toBe(false);
    }
  });

  it("gives nothing by this right to the family, who read theirs another way", () => {
    expect(canRequest(family("c-1"), "read", request())).toBe(false);
  });
});

describe("who looks after a request (D-321)", () => {
  it("is whoever has it while they reach it, its Project Manager and a Super Admin", () => {
    const mine = request({ assigneeId: ME });
    expect(looksAfterRequest(staff("HL"), mine)).toBe(true);
    expect(looksAfterRequest(staff("HL"), request())).toBe(false);
    expect(looksAfterRequest(staff("HL", []), mine), "left the wedding").toBe(false);
    expect(looksAfterRequest(staff("PM"), request())).toBe(true);
    expect(looksAfterRequest(staff("PM"), request({ projectId: THEIRS }))).toBe(false);
    expect(looksAfterRequest(staff("SA", []), request({ assigneeId: null }))).toBe(true);
  });

  it("is nobody who only reads, nor the Hotel team once it is not about a hotel", () => {
    const mine = request({ assigneeId: ME });
    expect(looksAfterRequest(staff("SM"), mine)).toBe(false);
    expect(looksAfterRequest(staff("HT", []), { ...mine, isAboutHotel: true })).toBe(true);
    expect(looksAfterRequest(staff("HT", []), mine)).toBe(false);
    expect(looksAfterRequest(family(ME), mine)).toBe(false);
  });
});

describe("who moves a request (permission-matrix §7)", () => {
  const mine = request({ assigneeId: ME });

  it("lets whoever has it ask, and answer a question or a cry for help, but not a change", () => {
    const creative = staff("CD");
    expect(canMoveRequest(creative, mine, "submitted", "under_review")).toBe(true);
    expect(canMoveRequest(creative, mine, "under_review", "clarification_requested")).toBe(true);
    expect(canMoveRequest(creative, mine, "under_review", "answered")).toBe(true);
    const help = { ...mine, kind: "support" } as const;
    expect(canMoveRequest(creative, help, "under_review", "answered")).toBe(true);
    const change = { ...mine, kind: "change_request" } as const;
    for (const to of ["answered", "accepted", "rejected"]) {
      expect(canMoveRequest(creative, change, "under_review", to), to).toBe(false);
    }
    expect(canMoveRequest(staff("PM"), change, "under_review", "accepted")).toBe(true);
  });

  it("moves nothing for someone who has it no more, or has left its wedding", () => {
    expect(canMoveRequest(staff("CD"), request(), "submitted", "under_review")).toBe(false);
    expect(canMoveRequest(staff("CD", []), mine, "submitted", "under_review")).toBe(false);
  });

  it("closes one that was settled, for whoever has it, the Project Manager and a Super Admin", () => {
    for (const from of ["answered", "rejected", "implemented"]) {
      expect(canMoveRequest(staff("CD"), mine, from, "closed"), from).toBe(true);
      expect(canMoveRequest(staff("PM"), request(), from, "closed"), from).toBe(true);
      expect(canMoveRequest(staff("VC"), request(), from, "closed"), from).toBe(false);
    }
    expect(canMoveRequest(staff("SA", []), request(), "under_review", "closed")).toBe(false);
  });

  it("is brought back to be checked by either of the family, and by no other family", () => {
    for (const from of ["clarification_requested", "answered"]) {
      expect(canMoveRequest(family("c-2"), request(), from, "under_review"), from).toBe(true);
      expect(canMoveRequest(family("c-2", [THEIRS]), request(), from, "under_review")).toBe(false);
    }
    expect(canMoveRequest(family("c-2"), request(), "submitted", "under_review")).toBe(false);
  });

  it("is taken back by whoever asked, and not by the other of the family", () => {
    expect(canMoveRequest(family("c-1"), request(), "under_review", "withdrawn")).toBe(true);
    expect(canMoveRequest(family("c-2"), request(), "under_review", "withdrawn")).toBe(false);
    expect(canMoveRequest(family("c-1"), request(), "implemented", "withdrawn")).toBe(false);
  });
});

it("says what a family may ask of one wedding (permission-matrix §3 lines 99 to 102)", () => {
  const anything = ["question", "change_request", "support"];
  expect(weddingRequestTypes("active")).toEqual(anything);
  expect(weddingRequestTypes("on_hold")).toEqual(anything);
  expect(weddingRequestTypes("closed_in_window")).toEqual(["support"]);
  expect(weddingRequestTypes("archived")).toEqual([]);
  expect(weddingRequestTypes("none")).toEqual([]);
});
