import { describe, expect, it, vi } from "vitest";

import { Prisma } from "../../../generated/prisma/client.js";
import { FakeRepository, harness, row } from "./testing/staff-users-harness.js";

describe("StaffUsersService", () => {
  it("refuses to create a user with an email already in use", async () => {
    const repo = new FakeRepository({}, true);
    await expect(
      harness(repo).service.create({ name: "X", email: "taken@example.com" }, "sa"),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("maps a concurrent duplicate-email insert (P2002) to 409, not 500", async () => {
    const repo = new FakeRepository(); // emailExists=false, so the pre-check passes and the insert races
    repo.create = vi.fn(async () => {
      throw new Prisma.PrismaClientKnownRequestError("duplicate", {
        code: "P2002",
        clientVersion: "test",
      });
    });
    await expect(
      harness(repo).service.create({ name: "Race", email: "race@example.com" }, "sa"),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("creates an invited staff user, mints an invite, queues the delivery, and audits it", async () => {
    const repo = new FakeRepository({ "user-new": row("user-new", "invited") });
    const { service, record, issueInvite, queue } = harness(repo);
    const view = await service.create(
      { name: "New Staff", email: "new@example.com", phone: "+911234567890" },
      "sa",
    );
    expect(repo.create).toHaveBeenCalled();
    expect(view.status).toBe("invited");
    expect(issueInvite).toHaveBeenCalledWith("user-new", expect.anything());
    expect(queue).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: "user-new",
        channel: "email",
        templateKey: "staff.invite",
        variables: expect.objectContaining({
          name: "New Staff",
          activationUrl: expect.stringContaining("raw-invite-token"),
        }),
      }),
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "create", entityType: "user" }),
      expect.anything(),
    );
  });

  it("rejects an illegal status transition", async () => {
    const repo = new FakeRepository({ u: row("u", "invited") });
    await expect(
      harness(repo).service.setStatus("u", { status: "active" }, "sa"),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(repo.setStatus).not.toHaveBeenCalled();
  });

  it("disables an active user, audits it, and revokes their sessions", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    const { service, record, revokeAllForUser } = harness(repo);
    await service.setStatus("u", { status: "disabled" }, "sa");
    expect(repo.setStatus).toHaveBeenCalledWith("u", "disabled", "sa", expect.anything());
    expect(revokeAllForUser).toHaveBeenCalledWith("u", "account_disabled");
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "update", entityType: "user" }),
      expect.anything(),
    );
  });

  it("re-enables a disabled user without revoking (they have no live session)", async () => {
    const repo = new FakeRepository({ u: row("u", "disabled") });
    const { service, revokeAllForUser } = harness(repo);
    await service.setStatus("u", { status: "active" }, "sa");
    expect(repo.setStatus).toHaveBeenCalledWith("u", "active", "sa", expect.anything());
    expect(revokeAllForUser).not.toHaveBeenCalled();
  });

  it("soft-deletes a user, audits it, and revokes their sessions", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    const { service, record, revokeAllForUser } = harness(repo);
    await service.remove("u", "sa");
    expect(repo.softDelete).toHaveBeenCalledWith("u", "sa", expect.anything());
    expect(revokeAllForUser).toHaveBeenCalledWith("u", "account_deleted");
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "delete", entityType: "user" }),
      expect.anything(),
    );
  });

  it("invites someone again when they are turned back on before ever setting up (B4, D-277)", async () => {
    const repo = new FakeRepository({ u: row("u", "disabled") });
    repo.isActivated = vi.fn(async () => false);
    const { service, issueInvite, queue, record } = harness(repo);
    await service.setStatus("u", { status: "active" }, "sa");
    expect(repo.setStatus).toHaveBeenCalledExactlyOnceWith("u", "invited", "sa", expect.anything());
    expect(issueInvite).toHaveBeenCalledOnce();
    expect(queue).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: "u", templateKey: "staff.invite" }),
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ after: { status: "invited", reinvited: true } }),
      expect.anything(),
    );
  });

  it("says whose invite never arrived, asking only about people still invited (D-277)", async () => {
    const repo = new FakeRepository({
      a: row("a", "invited"),
      b: row("b", "invited"),
      c: row("c", "active"),
    });
    const { service, undelivered } = harness(repo);
    undelivered.mockResolvedValue(new Set(["b"]));
    const { items } = await service.list({ limit: 50 });
    expect(items.map((user) => user.inviteFailed)).toEqual([false, true, false]);
    expect(undelivered).toHaveBeenCalledExactlyOnceWith(["a", "b"], "staff.invite");
  });

  it("asks nothing about invites when nobody is waiting on one", async () => {
    const { service, undelivered } = harness(new FakeRepository({ c: row("c", "active") }));
    expect((await service.get("c")).inviteFailed).toBe(false);
    expect(undelivered).not.toHaveBeenCalled();
  });

  it("re-activates a disabled user who had activated (B4)", async () => {
    const repo = new FakeRepository({ u: row("u", "disabled") });
    repo.isActivated = vi.fn(async () => true);
    await harness(repo).service.setStatus("u", { status: "active" }, "sa");
    expect(repo.setStatus).toHaveBeenCalledWith("u", "active", "sa", expect.anything());
  });

  it("refuses disabling the last active Super Admin (B3)", async () => {
    const repo = new FakeRepository({ u: { ...row("u", "active"), roleKeys: ["super_admin"] } });
    const { service, userCount } = harness(repo);
    userCount.mockResolvedValueOnce(1).mockResolvedValueOnce(0); // target is an active SA; no other
    await expect(service.setStatus("u", { status: "disabled" }, "sa")).rejects.toMatchObject({
      code: "conflict",
      message: "They are the only Super Admin. Make someone else a Super Admin first",
    });
    expect(repo.setStatus).not.toHaveBeenCalled();
  });

  it("disables a Super Admin when another active one remains (B3)", async () => {
    const repo = new FakeRepository({ u: { ...row("u", "active"), roleKeys: ["super_admin"] } });
    const { service, userCount } = harness(repo);
    userCount.mockResolvedValueOnce(1).mockResolvedValueOnce(1); // another active SA exists
    await service.setStatus("u", { status: "disabled" }, "sa");
    expect(repo.setStatus).toHaveBeenCalledWith("u", "disabled", "sa", expect.anything());
  });

  it("refuses deleting the last active Super Admin (B3)", async () => {
    const repo = new FakeRepository({ u: { ...row("u", "active"), roleKeys: ["super_admin"] } });
    const { service, userCount } = harness(repo);
    userCount.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    await expect(service.remove("u", "sa")).rejects.toMatchObject({ code: "conflict" });
    expect(repo.softDelete).not.toHaveBeenCalled();
  });

  it("404s a missing staff user", async () => {
    await expect(harness(new FakeRepository()).service.get("missing")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("re-invites an invited user: issues a fresh invite, re-queues delivery, and audits it (B2)", async () => {
    const repo = new FakeRepository({ u: row("u", "invited") });
    const { service, record, issueInvite, queue } = harness(repo);
    const view = await service.reinvite("u");
    expect(view.status).toBe("invited");
    expect(issueInvite).toHaveBeenCalledWith("u", expect.anything());
    expect(queue).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: "u", templateKey: "staff.invite" }),
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "update",
        entityType: "user",
        after: expect.objectContaining({ reinvited: true }),
      }),
      expect.anything(),
    );
  });

  it("refuses to re-invite a user who is not invited (B2)", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    const { service, issueInvite } = harness(repo);
    await expect(service.reinvite("u")).rejects.toMatchObject({ code: "conflict" });
    expect(issueInvite).not.toHaveBeenCalled();
  });
});
