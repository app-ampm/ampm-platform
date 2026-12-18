import { describe, expect, it } from "vitest";

import { describeUserAgent, deviceId } from "./device.js";

describe("devices (D-232)", () => {
  it("accepts a base64url id and refuses anything else", () => {
    expect(deviceId.safeParse("a".repeat(43)).success).toBe(true);
    expect(deviceId.safeParse("short").success).toBe(false);
    expect(deviceId.safeParse(`${"a".repeat(40)}<b>`).success).toBe(false);
    expect(deviceId.safeParse("a".repeat(65)).success).toBe(false);
  });

  it("names browsers, systems and the app in plain words", () => {
    const mac =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    const iphone =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
    const edge = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36 Edg/131.0";
    expect(describeUserAgent(mac)).toBe("Chrome on macOS");
    expect(describeUserAgent(iphone)).toBe("Safari on iPhone");
    expect(describeUserAgent(edge)).toBe("Edge on Windows");
    expect(describeUserAgent("AMPM/1 CFNetwork/1568.200.51 Darwin/24.1.0")).toBe(
      "the AMPM app on iPhone or iPad",
    );
    expect(describeUserAgent("okhttp/4.12.0")).toBe("the AMPM app on Android");
    expect(describeUserAgent(null)).toBe("an unrecognised browser or app");
  });
});
