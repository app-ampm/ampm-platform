import { describe, expect, it } from "vitest";

import {
  DEMO_FORM,
  demoReducer,
  destinationsOf,
  greetingName,
  type AskedDemo,
  type DemoEvent,
  type DemoState,
} from "./demo-request.state";

const FIRST = "0192f1a0-0000-7000-8000-000000000001";
const ASKED: AskedDemo = {
  request: {
    ...{ name: "Ananya Rao", phone: "+919876543210", email: "ananya@example.com" },
    consentMarketing: false,
  },
  sent: { requestId: FIRST, expiresInSeconds: 300, resendAfterSeconds: 30, by: ["whatsapp"] },
  resendAt: 1_000,
};
const after = (...events: DemoEvent[]): DemoState => events.reduce(demoReducer, DEMO_FORM);
const SENT: DemoEvent = { type: "sent", asked: ASKED };

describe("the demo, step by step", () => {
  it("asks for the code once it was sent", () => {
    expect(after(SENT)).toEqual({ step: "code", asked: ASKED, code: "", isResent: false });
  });

  it("drops what a code was refused for as the next one is typed", () => {
    const refused = after(
      SENT,
      { type: "typed", code: "111111" },
      { type: "codeRefused", message: "No" },
    );
    expect(refused).toMatchObject({ code: "111111", codeError: "No" });
    expect(demoReducer(refused, { type: "typed", code: "2" })).toMatchObject({
      code: "2",
      codeError: undefined,
    });
  });

  it("empties the field for a new code, and says that one was sent", () => {
    const sent = { ...ASKED.sent, resendAfterSeconds: 45 };
    const again = after(
      SENT,
      { type: "typed", code: "111111" },
      { type: "resent", sent, resendAt: 9 },
    );
    expect(again).toMatchObject({ code: "", isResent: true, asked: { sent, resendAt: 9 } });
  });

  it("remembers whose form a corrected one stands in for", () => {
    expect(after(SENT, { type: "backToForm" })).toMatchObject({ step: "form", replaces: FIRST });
    expect(after(SENT, { type: "backToForm", refusal: "Start again" })).toMatchObject({
      refusal: "Start again",
    });
  });

  it("ends on what the code led to, and an answer that comes late changes nothing", () => {
    const opened: DemoEvent = { type: "opened", opened: { outcome: "client" } };
    expect(after(SENT, opened)).toMatchObject({ step: "done", opened: { outcome: "client" } });
    expect(after(SENT, { type: "backToForm" }, opened).step).toBe("form");
  });
});

describe("destinationsOf", () => {
  const request = { phone: "+447911123456", email: "ananya@example.com" };

  it("names each address by the way the code went to it", () => {
    expect(destinationsOf({ by: ["sms", "email"] }, request)).toEqual([
      { way: "sms", address: request.phone },
      { way: "email", address: request.email },
    ]);
  });

  it("names no address they never gave", () => {
    expect(destinationsOf({ by: ["whatsapp", "email"] }, { email: request.email })).toEqual([
      { way: "email", address: request.email },
    ]);
  });
});

it("greets by the first name", () => {
  expect(greetingName("  Ananya  Rao ")).toBe("Ananya");
});
