import { describe, expect, it, vi } from "vitest";

import type { Principal } from "../../../policy/principal.types.js";
import { staffPrincipal } from "../../../policy/testing/staff-principal.js";
import type { OwnNotificationsRepository } from "./own-notifications.repository.js";
import { OwnNotificationsService } from "./own-notifications.service.js";

const USER = "018f0000-0000-7000-8000-0000000000aa";

/** An inbox with two unread notices, recording whose inbox each call asked for. */
function inboxStub() {
  const stub = {
    list: vi.fn(async () => ({ rows: [], nextCursor: null })),
    countUnread: vi.fn(async () => 2),
    find: vi.fn(async () => null),
    markRead: vi.fn(async () => undefined),
    markAllRead: vi.fn(async () => 2),
  };
  return { stub, repo: stub as unknown as OwnNotificationsRepository };
}

function principalOf(type: "client" | "demo"): Principal {
  return {
    type,
    userId: USER,
    name: "Test Prospect",
    email: null,
    phone: null,
    status: "active",
    lastLoginAt: null,
    memberships: [],
    entitlements: {
      modules: [],
      readOnlyModules: [],
      hotelReach: [],
      financeReach: [],
      requestTypes: { wedding: [], account: [] },
      signInRefused: false,
    },
  };
}

describe("OwnNotificationsService (D-209)", () => {
  it("reads a client's, the demo's and every staff role's own inbox, by their own user id", async () => {
    const { stub, repo } = inboxStub();
    const service = new OwnNotificationsService(repo);
    for (const principal of [principalOf("client"), principalOf("demo")]) {
      expect(await service.unreadCount(principal)).toEqual({ unread: 2 });
    }
    const staff = staffPrincipal(["CD"]);
    expect(await service.markAllRead(staff)).toEqual({ marked: 2 });
    expect(stub.countUnread).toHaveBeenCalledWith(USER);
    expect(stub.markAllRead).toHaveBeenCalledWith(staff.userId);
  });

  it("answers a system principal, which has no inbox, with the 404 of a missing notice", async () => {
    const { stub, repo } = inboxStub();
    const service = new OwnNotificationsService(repo);
    await expect(service.unreadCount({ type: "system", name: "worker" })).rejects.toMatchObject({
      code: "not_found",
    });
    expect(stub.countUnread).not.toHaveBeenCalled();
  });

  it("refuses to mark a notice that is not in the caller's inbox, and changes nothing", async () => {
    const { stub, repo } = inboxStub();
    const service = new OwnNotificationsService(repo);
    await expect(service.markRead(principalOf("client"), USER)).rejects.toMatchObject({
      code: "not_found",
    });
    expect(stub.markRead).not.toHaveBeenCalled();
  });
});
