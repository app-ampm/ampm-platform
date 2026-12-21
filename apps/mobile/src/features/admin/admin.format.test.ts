import { errors, type UserStatus } from "@ampm/core";

import {
  inviteToast,
  lastHereLabel,
  peopleMatching,
  peopleTitle,
  refusalReason,
  roleName,
  roleSummary,
  signInCodeLabel,
  signInCodeTone,
  staffUserSummary,
  userStatusLabel,
  userStatusTone,
  waitingTitle,
} from "./admin.format";
import { staffUserFixture } from "./admin.test-utils";

const account = (status: UserStatus, inviteFailed = false) => ({ status, inviteFailed });

describe("admin.format", () => {
  it("labels each account status and gives it the right chip tone", () => {
    expect(userStatusLabel(account("active"))).toBe("Active");
    expect(userStatusLabel(account("invited"))).toBe("Invited");
    expect(userStatusLabel(account("disabled"))).toBe("Turned off");
    expect(userStatusLabel(account("locked"))).toBe("Locked out");
    expect(userStatusTone(account("active"))).toBe("success");
    expect(userStatusTone(account("invited"))).toBe("warning");
    expect(userStatusTone(account("disabled"))).toBe("neutral");
    expect(userStatusTone(account("locked"))).toBe("danger");
  });

  it("says when an invite never arrived, on the chip and once it is sent again (D-277)", () => {
    expect(userStatusLabel(account("invited", true))).toBe("Invite didn’t arrive");
    expect(userStatusTone(account("invited", true))).toBe("danger");
    expect(inviteToast({ email: "noor@example.com", inviteFailed: true })).toEqual({
      title: "The invite to noor@example.com didn’t go through",
      tone: "danger",
    });
  });

  it("gives the server's reason for a refusal, and general words for a failure", () => {
    const refused = errors.conflict("They are the only Super Admin");
    expect(refusalReason(refused, "It didn’t work")).toBe("They are the only Super Admin");
    expect(refusalReason(errors.notFound("No such staff user"), "It didn’t work")).toBe(
      "It didn’t work",
    );
    expect(refusalReason(new Error("socket hang up"), "It didn’t work")).toBe("It didn’t work");
  });

  it("maps a role key to its display name and leaves an unknown key as itself", () => {
    expect(roleName("super_admin")).toBe("Super Admin");
    expect(roleName("sales")).toBe("Sales / Relationship Manager");
    expect(roleName("project_manager")).toBe("Wedding Project Manager");
    expect(roleName("not_a_role")).toBe("not_a_role");
  });

  it("joins the roles, and says so when there are none", () => {
    expect(roleSummary({ roles: ["super_admin", "finance"], roleNames: [] })).toBe(
      "Super Admin, Finance / Accounts",
    );
    expect(roleSummary({ roles: [], roleNames: [] })).toBe("No roles");
  });

  it("D-164: names a custom role as the API names it, never by its generated key", () => {
    const user = {
      roles: ["sales", "custom_17f1e5aa-c24b-4962-ac20-f9420801c79f"],
      roleNames: ["Sales / Relationship Manager", "Sales assistant"],
    };
    expect(roleSummary(user)).toBe("Sales / Relationship Manager, Sales assistant");
  });

  it("says when they were last here, or 'Never' when they have not signed in", () => {
    const now = new Date(2026, 10, 2, 17, 30);
    const earlier = new Date(2026, 10, 2, 14, 0).toISOString();
    expect(lastHereLabel(null, now)).toBe("Never");
    expect(lastHereLabel(earlier, now)).toBe("Today, 14:00");
  });

  it("says whether they sign in with a code, in gold while it still has to be set up", () => {
    const on = { mfaEnabled: true, status: "active" } as const;
    const missing = { mfaEnabled: false, status: "active" } as const;
    const off = { mfaEnabled: false, status: "disabled" } as const;
    expect([on, missing, off].map(signInCodeLabel)).toEqual(["Yes", "Not set up", "No"]);
    expect([on, missing, off].map(signInCodeTone)).toEqual(["success", "danger", "neutral"]);
  });

  it("counts the people in the title only once they are all loaded", () => {
    const one = staffUserFixture();
    expect(peopleTitle(undefined)).toBe("People");
    expect(peopleTitle({ items: [], nextCursor: null })).toBe("People");
    expect(peopleTitle({ items: [one], nextCursor: null })).toBe("One person");
    expect(peopleTitle({ items: [one, one], nextCursor: null })).toBe("2 people");
    expect(peopleTitle({ items: [one, one], nextCursor: one.id })).toBe("People");
  });

  it("finds people by part of a name or an email", () => {
    const eva = staffUserFixture();
    const imran = staffUserFixture({ name: "Imran Qureshi", email: "imran@example.com" });
    expect(peopleMatching([eva, imran], "  QURE ")).toEqual([imran]);
    expect(peopleMatching([eva, imran], "eva@")).toEqual([eva]);
    expect(peopleMatching([eva, imran], " ")).toEqual([eva, imran]);
  });

  it("titles whoever has not taken up their invite", () => {
    expect(waitingTitle(1)).toBe("Waiting for one person");
    expect(waitingTitle(3)).toBe("Waiting for three people");
  });

  it("summarises a user's roles and status for a screen reader", () => {
    expect(staffUserSummary(staffUserFixture())).toBe("Super Admin, Active");
    expect(staffUserSummary(staffUserFixture({ roles: [], status: "disabled" }))).toBe(
      "No roles, Turned off",
    );
  });
});
