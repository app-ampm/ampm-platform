import { describe, expect, it, vi } from "vitest";

import { Prisma } from "../../../generated/prisma/client.js";
import { FakeRepository, harness, row } from "./testing/staff-users-harness.js";

describe("StaffUsersService.update", () => {
  it("corrects a name and phone without touching the sign-in", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    const { service, record, revokeAllForUser, queue } = harness(repo);
    await service.update("u", { name: "Eva Menon", phone: "+919900000000" }, "sa");
    expect(repo.update).toHaveBeenCalledWith(
      "u",
      { name: "Eva Menon", phone: "+919900000000" },
      "sa",
      expect.anything(),
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        before: expect.objectContaining({ name: "Dev Staff", email: "u@example.com", phone: null }),
        after: expect.objectContaining({
          name: "Eva Menon",
          email: "u@example.com",
          phone: "+919900000000",
        }),
      }),
      expect.anything(),
    );
    expect(revokeAllForUser).not.toHaveBeenCalled();
    expect(queue).not.toHaveBeenCalled();
  });

  it("signs a person out, retires their old links and tells them when their email changes", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    const { service, revokeAllForUser, retireSignInTokens, issueInvite, queue } = harness(repo);
    await service.update("u", { email: "eva@example.com" }, "sa");
    expect(retireSignInTokens).toHaveBeenCalledWith("u", expect.anything());
    expect(revokeAllForUser).toHaveBeenCalledWith("u", "email_changed");
    expect(issueInvite).not.toHaveBeenCalled();
    expect(queue).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: "u", templateKey: "auth.email_changed" }),
    );
  });

  it("sends an invited person their invite again, at the corrected address", async () => {
    const repo = new FakeRepository({ u: row("u", "invited") });
    const { service, revokeAllForUser, issueInvite, queue } = harness(repo);
    await service.update("u", { email: "eva@example.com" }, "sa");
    expect(issueInvite).toHaveBeenCalledWith("u", expect.anything());
    expect(queue).toHaveBeenCalledTimes(1);
    expect(queue).toHaveBeenCalledWith(expect.objectContaining({ templateKey: "staff.invite" }));
    expect(revokeAllForUser).not.toHaveBeenCalled();
  });

  it("does not write to a person whose account is off", async () => {
    const repo = new FakeRepository({ u: row("u", "disabled") });
    const { service, queue, issueInvite } = harness(repo);
    await service.update("u", { email: "eva@example.com" }, "sa");
    expect(queue).not.toHaveBeenCalled();
    expect(issueInvite).not.toHaveBeenCalled();
  });

  it("refuses an email someone else uses, before or during the write", async () => {
    const taken = new FakeRepository({ u: row("u", "active") }, true);
    await expect(
      harness(taken).service.update("u", { email: "taken@example.com" }, "sa"),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(taken.update).not.toHaveBeenCalled();

    const raced = new FakeRepository({ u: row("u", "active") });
    raced.update = vi.fn(async () => {
      throw new Prisma.PrismaClientKnownRequestError("duplicate", {
        code: "P2002",
        clientVersion: "test",
      });
    });
    await expect(
      harness(raced).service.update("u", { email: "raced@example.com" }, "sa"),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("looks for the email on everyone else, not on the person themselves", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    await harness(repo).service.update("u", { email: "U@example.com" }, "sa");
    expect(repo.emailExists).toHaveBeenCalledWith("U@example.com", "u");
  });

  it("keeps the change when the email about it can't be queued", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    const { service, queue, warn } = harness(repo);
    queue.mockRejectedValueOnce(new Error("redis down"));
    await expect(service.update("u", { email: "eva@example.com" }, "sa")).resolves.toMatchObject({
      id: "u",
    });
    expect(warn).toHaveBeenCalledWith("staff.email_change.notify_failed", expect.anything());
  });
});
