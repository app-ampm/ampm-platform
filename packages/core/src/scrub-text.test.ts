import { describe, expect, it } from "vitest";

import { scrubText } from "./scrub-text";

describe("scrubText", () => {
  it("masks emails, phone numbers and tokens", () => {
    expect(scrubText("No user asha.k+1@example.co.in, +91 98765 43210")).toBe(
      "No user [email], [number]",
    );
    expect(scrubText(`Bearer ${"aB3_".repeat(10)}.${"x".repeat(8)}.sig`)).toBe("Bearer [token]");
    expect(scrubText("retry with code=123456&next=1")).toBe("retry with code=[redacted]&next=1");
  });

  it("drops what follows ? or # in an address", () => {
    expect(scrubText("GET https://app.example.test/reset#abc failed")).toBe(
      "GET https://app.example.test/reset failed",
    );
  });

  it("keeps record ids, statuses and short numbers", () => {
    const text = "Enquiry 0192f3a0-7d3e-7b1a-9c2f-0000000000d4 refused with 409 after 1500 ms";
    expect(scrubText(text)).toBe(text);
  });
});
