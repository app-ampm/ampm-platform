import { describe, expect, it } from "vitest";

import { WRONG_CODE } from "../testing/access-changes-fake.js";
import { FakeRepository, harness, row } from "./testing/staff-users-harness.js";

const superAdmin = (status: "active" | "disabled") => ({
  ...row("u", status),
  roleKeys: ["super_admin"],
});

/** The code and the notices that go with a colleague's sign-in (D-447). */
describe("StaffUsersService: the code of whoever changes a sign-in", () => {
  it("is asked for a new email, and never written down with it", async () => {
    const repo = new FakeRepository({ u: row("u", "active") });
    const { service, access, record } = harness(repo);
    await service.update("u", { email: "eva@example.com", code: "123456" }, "sa");
    expect(access.confirm).toHaveBeenCalledWith("sa", "123456");
    expect(access.spent).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(JSON.stringify([repo.update.mock.calls, record.mock.calls])).not.toContain("123456");
  });

  it("is not asked for a name, a phone or the same email", async () => {
    const { service, access } = harness(new FakeRepository({ u: row("u", "active") }));
    await service.update("u", { name: "Eva", phone: null, email: "u@example.com" }, "sa");
    expect(access.confirm).not.toHaveBeenCalled();
  });

  it("changes nothing when it is wrong", async () => {
    const repo = new FakeRepository({ u: row("u", "active"), off: row("off", "disabled") });
    const { service, access } = harness(repo);
    access.confirm.mockRejectedValue(WRONG_CODE);
    const refusals = [
      service.update("u", { email: "eva@example.com" }, "sa"),
      service.setStatus("off", { status: "active" }, "sa"),
    ];
    for (const refusal of refusals)
      await expect(refusal).rejects.toMatchObject({ code: "validation_failed" });
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setStatus).not.toHaveBeenCalled();
  });

  it("stays good when the email is taken, or the account isn't off", async () => {
    const repo = new FakeRepository({ u: row("u", "active") }, true);
    const { service, access } = harness(repo);
    await expect(service.update("u", { email: "t@example.com" }, "sa")).rejects.toThrow();
    await expect(service.setStatus("u", { status: "active" }, "sa")).rejects.toThrow();
    expect(access.confirm).toHaveBeenCalledTimes(2);
    expect(access.spent).not.toHaveBeenCalled();
  });

  it("is asked for turning an account back on, never for turning one off", async () => {
    const repo = new FakeRepository({ on: row("on", "active"), off: row("off", "disabled") });
    const { service, access } = harness(repo);
    await service.setStatus("on", { status: "disabled" }, "sa");
    expect(access.confirm).not.toHaveBeenCalled();
    await service.setStatus("off", { status: "active", code: "123456" }, "sa");
    expect(access.confirm).toHaveBeenCalledWith("sa", "123456");
    expect(access.spent).toHaveBeenCalledTimes(1);
  });
});

describe("StaffUsersService: what the Super Admins hear", () => {
  it("is that one is back, and that one signs in with another email", async () => {
    const back = harness(new FakeRepository({ u: superAdmin("disabled") }));
    await back.service.setStatus("u", { status: "active" }, "sa");
    expect(back.access.superAdminAdded).toHaveBeenCalledExactlyOnceWith("u");

    const moved = harness(new FakeRepository({ u: superAdmin("active") }));
    await moved.service.update("u", { name: "Eva" }, "sa");
    expect(moved.access.superAdminSignInChanged).not.toHaveBeenCalled();
    await moved.service.update("u", { email: "eva@example.com" }, "sa");
    expect(moved.access.superAdminSignInChanged).toHaveBeenCalledExactlyOnceWith("u");
  });

  it("is nothing about anybody else", async () => {
    const repo = new FakeRepository({ u: row("u", "active"), off: row("off", "disabled") });
    const { service, access } = harness(repo);
    await service.update("u", { email: "eva@example.com" }, "sa");
    await service.setStatus("off", { status: "active" }, "sa");
    expect(access.superAdminAdded).not.toHaveBeenCalled();
    expect(access.superAdminSignInChanged).not.toHaveBeenCalled();
  });
});
