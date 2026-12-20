import { pushStatus, shouldOfferPush } from "./push-status";

describe("pushStatus", () => {
  it("is on only when the phone allows it, the person chose it and AMPM has the phone", () => {
    expect(pushStatus({ permission: "granted", choice: "on" }, true)).toBe("on");
    expect(pushStatus({ permission: "granted", choice: "on" }, false)).toBe("off");
    expect(pushStatus({ permission: "askable", choice: "on" }, true)).toBe("off");
    expect(pushStatus({ permission: "granted", choice: "off" }, true)).toBe("off");
  });

  it("says when the phone's settings refuse, and when there is nothing to switch", () => {
    expect(pushStatus({ permission: "blocked", choice: "on" }, true)).toBe("blocked");
    expect(pushStatus(null, true)).toBe("unavailable");
  });
});

describe("shouldOfferPush", () => {
  it.each([
    ["never asked here", { permission: "askable", choice: null }, true],
    ["allowed by someone else on this phone", { permission: "granted", choice: null }, true],
    ["reinstalled since saying yes", { permission: "askable", choice: "on" }, true],
    ["already on", { permission: "granted", choice: "on" }, false],
    ["said not now", { permission: "askable", choice: "off" }, false],
    ["refused in the settings", { permission: "blocked", choice: null }, false],
  ] as const)("%s", (_name, answer, expected) => {
    expect(shouldOfferPush(answer)).toBe(expected);
  });

  it("offers nothing until the phone has answered", () => {
    expect(shouldOfferPush(null)).toBe(false);
  });
});
