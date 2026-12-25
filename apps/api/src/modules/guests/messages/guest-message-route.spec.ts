import { describe, expect, it } from "vitest";

import { routeOf, type Reachable, type RouteAsk } from "./guest-message-route.js";

const nobody: Reachable = {
  id: "nobody",
  ageBand: "adult",
  email: null,
  phone: null,
  whatsappNumber: null,
};
const byEmail: Reachable = { ...nobody, id: "email", email: "Meera@Example.com" };
const byPhone: Reachable = { ...nobody, id: "phone", phone: "+919876500101" };
const both: Reachable = { ...byPhone, id: "both", email: "raj@example.com" };

const ask = (extra: Partial<RouteAsk> = {}): RouteAsk => ({
  channel: "whatsapp",
  allowed: ["whatsapp", "email"],
  isWhatsappLive: false,
  isOptedIn: false,
  suppressed: new Set(),
  ...extra,
});
const wayOf = (people: readonly Reachable[], extra?: Partial<RouteAsk>) =>
  routeOf(people, ask(extra)).way;

describe("routeOf (AC-28.3)", () => {
  it("leaves WhatsApp to the team while AMPM has no provider, whoever said yes to it", () => {
    expect(routeOf([both], ask({ isOptedIn: true }))).toEqual({ way: "by_hand", guestId: "both" });
    expect(wayOf([byEmail])).toBe("email");
  });

  it("uses a provider only for a household that said yes", () => {
    const isWhatsappLive = true;
    expect(wayOf([both], { isWhatsappLive, isOptedIn: true })).toBe("whatsapp");
    expect(wayOf([both], { isWhatsappLive })).toBe("email");
    expect(wayOf([byPhone], { isWhatsappLive })).toBe("by_hand");
  });

  it("emails first when that is asked for, and goes by the number of who has no email", () => {
    expect(wayOf([both], { channel: "email" })).toBe("email");
    expect(wayOf([byPhone], { channel: "email" })).toBe("by_hand");
    const live = { channel: "email", isWhatsappLive: true, isOptedIn: true } as const;
    expect(wayOf([byPhone], live)).toBe("whatsapp");
  });

  it("keeps to the ways the invitation may go", () => {
    expect(wayOf([byPhone], { channel: "email", allowed: ["email"] })).toBeNull();
    expect(wayOf([byEmail], { allowed: ["whatsapp", "print"] })).toBeNull();
  });

  it("writes to the first adult it can reach, never to a child", () => {
    const child: Reachable = { ...both, id: "child", ageBand: "child" };
    expect(routeOf([nobody, child, byPhone], ask())).toEqual({ way: "by_hand", guestId: "phone" });
    expect(wayOf([child])).toBeNull();
  });

  it("does not write to an address a message came back from, however it is written", () => {
    const suppressed = new Set(["meera@example.com"]);
    expect(wayOf([byEmail], { suppressed })).toBeNull();
    expect(wayOf([{ ...byEmail, phone: "+919876500101" }], { channel: "email", suppressed })).toBe(
      "by_hand",
    );
  });
});
