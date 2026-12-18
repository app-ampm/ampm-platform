import { describe, expect, it } from "vitest";

import { CONFIG_REGISTRY } from "./config.js";
import { legalConsentRequest, legalConsentRequired, legalVersions } from "./legal-consent.js";
import { clientSignInRequest } from "./sign-in.js";

describe("legal consent (D-231)", () => {
  const current = { privacy: "2026-10", terms: "2026-10" };

  it("asks someone who never accepted, or whose versions are behind", () => {
    expect(legalConsentRequired(current, null)).toBe(true);
    expect(
      legalConsentRequired(current, { privacyVersion: "2026-10", termsVersion: "2026-10" }),
    ).toBe(false);
    expect(
      legalConsentRequired(current, { privacyVersion: "2026-09", termsVersion: "2026-10" }),
    ).toBe(true);
    expect(
      legalConsentRequired(current, { privacyVersion: "2026-10", termsVersion: "2026-09" }),
    ).toBe(true);
  });

  it("accepts exactly the two versions, nothing else", () => {
    expect(
      legalConsentRequest.safeParse({ privacyVersion: "v1", termsVersion: "v1" }).success,
    ).toBe(true);
    expect(legalConsentRequest.safeParse({ privacyVersion: "v1" }).success).toBe(false);
    expect(
      legalConsentRequest.safeParse({ privacyVersion: "v1", termsVersion: "v1", userId: "x" })
        .success,
    ).toBe(false);
    expect(legalConsentRequest.safeParse({ privacyVersion: " ", termsVersion: "v1" }).success).toBe(
      false,
    );
  });

  it("ships versions matching the leads' privacy notice, editable by configuration", () => {
    expect(CONFIG_REGISTRY["legal.versions"].default).toEqual({
      privacy: "2026-10",
      terms: "2026-10",
    });
    expect(legalVersions.safeParse({ privacy: "", terms: "x" }).success).toBe(false);
  });
});

describe("clientSignInRequest rememberDevice (D-231)", () => {
  it("is off unless the client ticks it", () => {
    const base = { phone: "9876543210", code: "123456" };
    expect(clientSignInRequest.parse(base).rememberDevice).toBe(false);
    expect(clientSignInRequest.parse({ ...base, rememberDevice: true }).rememberDevice).toBe(true);
  });
});
