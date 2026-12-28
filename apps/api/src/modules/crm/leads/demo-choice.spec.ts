import { describe, expect, it } from "vitest";

import type { AddressHolder } from "../../../identity/address-holders.service.js";
import { chooseDemo } from "./demo-choice.js";

const PHONE = "+447911123456";
const EMAIL = "ira@example.com";
const BOTH = { phone: PHONE, email: EMAIL };
const client = (id: string): AddressHolder => ({ id, userType: "client" });
const demo = (id: string): AddressHolder => ({ id, userType: "demo" });

describe("chooseDemo (D-442)", () => {
  it("opens a new demo on every address nobody uses", () => {
    expect(chooseDemo(BOTH, { phone: [], email: [] })).toEqual({ kind: "new", addresses: BOTH });
    expect(chooseDemo({ phone: PHONE, email: null }, { phone: [], email: null })).toEqual({
      kind: "new",
      addresses: { phone: PHONE, email: null },
    });
  });

  it("lets them back into the demo that all their addresses open", () => {
    const back = { kind: "theirs", demoUserId: "d1" };
    expect(chooseDemo(BOTH, { phone: [demo("d1")], email: [demo("d1")] })).toEqual(back);
    expect(chooseDemo({ phone: null, email: EMAIL }, { phone: null, email: [demo("d1")] })).toEqual(
      back,
    );
  });

  it("tells a client to sign in, before a demo on the same mobile", () => {
    expect(chooseDemo(BOTH, { phone: [client("c1"), demo("d1")], email: [client("c1")] })).toEqual({
      kind: "client",
      userId: "c1",
    });
  });

  it("never lets one proven address into what the other opens, and doesn't say it is taken", () => {
    const own = { kind: "new", addresses: { phone: PHONE, email: null } };
    expect(chooseDemo(BOTH, { phone: [], email: [client("c1")] })).toEqual(own);
    expect(chooseDemo(BOTH, { phone: [], email: [demo("d1")] })).toEqual(own);
    const none = { kind: "new", addresses: { phone: null, email: null } };
    expect(chooseDemo(BOTH, { phone: [client("c1")], email: [client("c2")] })).toEqual(none);
    expect(chooseDemo(BOTH, { phone: [demo("d1")], email: [client("c1")] })).toEqual(none);
  });

  it("signs nobody in to an address that two logins share", () => {
    expect(
      chooseDemo({ phone: PHONE, email: null }, { phone: [demo("d1"), demo("d2")], email: null }),
    ).toEqual({ kind: "new", addresses: { phone: null, email: null } });
  });
});
