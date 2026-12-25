import type { NotificationTemplates } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { FakeNotificationRepository, makeService } from "../../../../test/notification-fakes.js";
import { DeliveryRefusedError, type NotificationAdapter } from "./notification.adapter.js";
import { NotificationFollowers, type NotificationMove } from "./notification-followers.js";
import type { GuestContact } from "./notification.repository.js";

const GUEST = "0192f3a0-7d3e-7b1a-9c2f-000000000001";
const MESSAGE = "0192f3a0-7d3e-7b1a-9c2f-000000000002";
const KEY = "guest_message.invitation";
const TEMPLATES: NotificationTemplates = {
  [KEY]: {
    email: { subject: "Hello", html: "<p>{{words}}</p>", text: "{{words}}" },
    whatsapp: { providerTemplateId: "ampm_guest_invitation", params: ["{{words}}"] },
  },
};
const CONTACT: GuestContact = {
  email: "meera@example.com",
  phone: "+919876500101",
  isWhatsappOptedIn: true,
};

/** A guest's message queued with a provider that takes it, or does `send` instead. */
function setUp(contact: GuestContact | null, send?: NotificationAdapter["send"]) {
  const repository = new FakeNotificationRepository();
  if (contact) repository.guests.set(GUEST, contact);
  const followers = new NotificationFollowers();
  const moves: NotificationMove[] = [];
  followers.register("guest_message.", async (_moved, move) => {
    moves.push(move);
  });
  const adapter = { send: vi.fn(send ?? (async () => ({ providerRef: "ref" }))) };
  const live = ["whatsapp"] as const;
  const service = makeService(repository, { adapter, templates: TEMPLATES, live, followers });
  const queue = (channel: "email" | "whatsapp") =>
    service.queue({
      recipientType: "guest",
      recipientId: GUEST,
      channel,
      eventType: KEY,
      templateKey: KEY,
      variables: { words: "Come" },
      entityType: "invitation_recipient",
      entityId: MESSAGE,
    });
  return { service, repository, adapter, moves, queue };
}

describe("a message to a guest (D-372)", () => {
  it("goes to the address on their household's row, and its follower hears that it went", async () => {
    const { queue, adapter, moves } = setUp(CONTACT);
    await queue("whatsapp");
    expect(adapter.send).toHaveBeenCalledWith(
      expect.objectContaining({ channel: "whatsapp", address: "+919876500101" }),
    );
    await queue("email");
    expect(adapter.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ channel: "email", address: "meera@example.com" }),
    );
    expect(moves).toEqual([
      { to: "sent", at: expect.any(Date) },
      { to: "sent", at: expect.any(Date) },
    ]);
  });

  it("goes by email to a household that never said yes to WhatsApp", async () => {
    const { queue, adapter } = setUp({ ...CONTACT, isWhatsappOptedIn: false });
    await queue("whatsapp");
    expect(adapter.send).toHaveBeenCalledWith(expect.objectContaining({ channel: "email" }));
  });

  it("goes by email when the provider's answer is no, and fails when there is none", async () => {
    const refuse: NotificationAdapter["send"] = async ({ channel }) => {
      if (channel === "whatsapp") throw new DeliveryRefusedError("131026");
      return { providerRef: "ref" };
    };
    const both = setUp(CONTACT, refuse);
    await both.queue("whatsapp");
    expect(both.moves).toEqual([{ to: "sent", at: expect.any(Date) }, { to: "rerouted" }]);
    const alone = setUp({ ...CONTACT, email: null }, refuse);
    await alone.queue("whatsapp");
    expect(alone.moves).toEqual([{ to: "failed", why: "refused" }]);
  });

  it("goes nowhere for one who is off the list, whose address came back, or whose gate is shut", async () => {
    const gone = setUp(null);
    await gone.queue("email");
    expect(gone.moves).toEqual([{ to: "failed", why: "no_address" }]);

    const back = setUp(CONTACT);
    back.repository.suppressed.add("meera@example.com");
    await back.queue("email");
    expect(back.moves).toEqual([{ to: "failed", why: "suppressed" }]);
    expect(await back.service.suppressedAmong(["Meera@example.com", "raj@example.com"])).toEqual(
      new Set(["meera@example.com"]),
    );

    const shut = setUp(CONTACT);
    shut.service.registerSendGate("guest_message.", async () => false);
    await shut.queue("email");
    expect(shut.moves).toEqual([{ to: "failed", why: "dropped" }]);
    expect(shut.adapter.send).not.toHaveBeenCalled();
  });

  it("is one follower's alone", () => {
    const followers = new NotificationFollowers();
    followers.register("guest_message.", async () => undefined);
    expect(() => followers.register("guest_message.", async () => undefined)).toThrow();
    expect(() => followers.register("", async () => undefined)).toThrow();
    expect(followers.of("staff.invite")).toBeUndefined();
  });
});
