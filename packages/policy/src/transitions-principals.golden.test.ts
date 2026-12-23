/**
 * Golden cases for who §7's people are: "The requester", "The owner", "The creator" and "The
 * assignee" are bound to the principal types the document gives each record (§6 and §5.9), never
 * matched by user id alone. Expected values come from docs/permission-matrix.md, line in the name.
 */
import { describe, expect, it } from "vitest";

import type { PolicyPrincipal } from "./engine";
import { canTransition } from "./transitions";

const staffMember: PolicyPrincipal = {
  type: "staff",
  userId: "u-1",
  roles: [],
  projectIds: ["p-1"],
};
const client: PolicyPrincipal = { type: "client", userId: "u-1", projectIds: ["p-1"] };
const guest: PolicyPrincipal = { type: "guest", userId: "u-1", projectIds: ["p-1"] };
const demo: PolicyPrincipal = { type: "demo", userId: "u-1", projectIds: ["p-1"] };
const mine = { projectId: "p-1", requesterId: "u-1" };

describe("§7 actors are bound to the principals the record allows", () => {
  it("§7 line 504 with §6 line 374: a guest or the demo withdraws the request they submitted", () => {
    for (const principal of [client, guest, demo]) {
      expect(
        canTransition(principal, "client_request", "submitted", "withdrawn", mine),
        principal.type,
      ).not.toBeNull();
    }
    const theirs = { projectId: "p-1", requesterId: "u-2" };
    expect(canTransition(guest, "client_request", "submitted", "withdrawn", theirs)).toBeNull();
  });

  it("§7 line 504 with §5.9 line 256: a client request's requester is a client, guest or demo", () => {
    expect(canTransition(staffMember, "client_request", "submitted", "withdrawn", mine)).toBeNull();
  });

  it("§7 lines 484-485 with §6 line 378: a task's owner and creator are staff; a client only reads tasks", () => {
    const owned = { projectId: "p-1", ownerId: "u-1", creatorId: "u-1" };
    expect(canTransition(staffMember, "task", "not_started", "completed", owned)).not.toBeNull();
    expect(canTransition(staffMember, "task", "in_progress", "cancelled", owned)).not.toBeNull();
    for (const principal of [client, guest, demo]) {
      expect(canTransition(principal, "task", "not_started", "completed", owned)).toBeNull();
      expect(canTransition(principal, "task", "in_progress", "cancelled", owned)).toBeNull();
    }
  });

  it("§7 line 436 with §5.9 line 257: an approval's requester is staff; clients decide, not submit", () => {
    expect(canTransition(staffMember, "approval", "draft", "submitted", mine)).not.toBeNull();
    expect(canTransition(client, "approval", "draft", "submitted", mine)).toBeNull();
  });

  it("§1 line 52, §7 line 504: a guest's request on another wedding is out of reach", () => {
    const elsewhere = { projectId: "p-9", requesterId: "u-1" };
    expect(canTransition(guest, "client_request", "submitted", "withdrawn", elsewhere)).toBeNull();
    expect(canTransition(client, "client_request", "submitted", "withdrawn", elsewhere)).toBeNull();
  });

  it("§7 lines 476-477: an incident's assignee is staff", () => {
    const assigned = { projectId: "p-1", assigneeId: "u-1" };
    expect(
      canTransition(staffMember, "incident", "assigned", "in_progress", assigned),
    ).not.toBeNull();
    expect(canTransition(client, "incident", "assigned", "in_progress", assigned)).toBeNull();
  });
});

describe("§7 'Either CR' means the representatives of that wedding or account", () => {
  const otherWedding: PolicyPrincipal = { type: "client", userId: "c-9", projectIds: ["p-9"] };
  const noMembership: PolicyPrincipal = { type: "client", userId: "c-0" };
  const onProject = { projectId: "p-1" };

  it("§1 line 52, §6 line 346, §7 line 437: another wedding's representative does not decide an approval", () => {
    expect(canTransition(client, "approval", "submitted", "approved", onProject)).not.toBeNull();
    expect(canTransition(otherWedding, "approval", "submitted", "approved", onProject)).toBeNull();
    expect(canTransition(noMembership, "approval", "submitted", "approved", onProject)).toBeNull();
    expect(canTransition(client, "approval", "submitted", "approved")).toBeNull();
  });

  it("§1 line 52, §7 lines 443-444: vendor decisions belong to that wedding's representatives", () => {
    for (const [from, to] of [
      ["option", "shortlisted"],
      ["option", "declined"],
      ["option", "selected"],
      ["shortlisted", "selected"],
      ["shortlisted", "declined"],
    ] as const) {
      expect(canTransition(client, "vendor_assignment", from, to, onProject)).not.toBeNull();
      expect(canTransition(otherWedding, "vendor_assignment", from, to, onProject)).toBeNull();
      expect(canTransition(noMembership, "vendor_assignment", from, to, onProject)).toBeNull();
    }
  });

  it("§6 line 346, §7 line 409: an enquiry before any wedding is the account's", () => {
    const accountClient: PolicyPrincipal = { type: "client", userId: "c-1", accountIds: ["a-1"] };
    const ownAccount = { accountId: "a-1" };
    expect(
      canTransition(accountClient, "hotel_enquiry", "draft", "submitted", ownAccount),
    ).not.toBeNull();
    expect(
      canTransition(accountClient, "hotel_enquiry", "draft", "submitted", { accountId: "a-2" }),
    ).toBeNull();
    expect(canTransition(accountClient, "hotel_enquiry", "draft", "submitted")).toBeNull();
    expect(canTransition(otherWedding, "hotel_enquiry", "draft", "submitted", ownAccount)).toBe(
      null,
    );
  });

  it("§7 (D-229): the account's client withdraws its enquiry; staff submit SM or HT only", () => {
    const accountClient: PolicyPrincipal = { type: "client", userId: "c-1", accountIds: ["a-1"] };
    const ownAccount = { accountId: "a-1" };
    for (const from of ["submitted", "negotiating", "client_decision"]) {
      expect(canTransition(accountClient, "hotel_enquiry", from, "closed", ownAccount)).not.toBe(
        null,
      );
    }
    expect(
      canTransition(accountClient, "hotel_enquiry", "submitted", "closed", { accountId: "a-2" }),
    ).toBeNull();
    const staffOf = (role: "SA" | "SM" | "HT" | "PM"): PolicyPrincipal => ({
      type: "staff",
      userId: "s-1",
      roles: [role],
      projectIds: [],
    });
    expect(canTransition(staffOf("SM"), "hotel_enquiry", "draft", "submitted")).not.toBeNull();
    expect(canTransition(staffOf("HT"), "hotel_enquiry", "draft", "submitted")).not.toBeNull();
    expect(canTransition(staffOf("SA"), "hotel_enquiry", "draft", "submitted")).toBeNull();
    expect(canTransition(staffOf("PM"), "hotel_enquiry", "draft", "submitted")).toBeNull();
  });

  it("§1 line 52: an account opens no wedding record its holder is not a member of", () => {
    const accountClient: PolicyPrincipal = { type: "client", userId: "c-1", accountIds: ["a-1"] };
    const weddingOfAccount = { projectId: "p-9", accountId: "a-1" };
    expect(
      canTransition(accountClient, "approval", "submitted", "approved", weddingOfAccount),
    ).toBeNull();
    expect(
      canTransition(
        accountClient,
        "vendor_assignment",
        "shortlisted",
        "selected",
        weddingOfAccount,
      ),
    ).toBeNull();
    const member: PolicyPrincipal = { ...accountClient, projectIds: ["p-9"] };
    expect(
      canTransition(member, "approval", "submitted", "approved", weddingOfAccount),
    ).not.toBeNull();
  });
});

describe("§7 lines 483 and 484: a task under way", () => {
  const manager: PolicyPrincipal = { ...staffMember, roles: ["PM"] };
  const move = (from: string, to: string) =>
    canTransition(manager, "task", from, to, { projectId: "p-1" });

  it("can be finished or get stuck, and one ticked by mistake opens again", () => {
    expect(move("in_progress", "completed")).not.toBeNull();
    expect(move("in_progress", "blocked")).not.toBeNull();
    expect(move("completed", "in_progress")).not.toBeNull();
  });

  it("stays cancelled once it is", () => {
    expect(move("cancelled", "in_progress")).toBeNull();
  });
});
