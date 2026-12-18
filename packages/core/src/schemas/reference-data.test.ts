import { describe, expect, it } from "vitest";

import {
  leadSourceCreateRequest,
  leadSourceKeyFor,
  leadSourceUpdateRequest,
  serviceTypeUpdateRequest,
} from "./reference-data.js";

describe("leadSourceKeyFor", () => {
  it("joins lowercase words with underscores", () => {
    expect(leadSourceKeyFor("Instagram — Spring 2027")).toBe("instagram_spring_2027");
    expect(leadSourceKeyFor("  Wedding Fair (Delhi) ")).toBe("wedding_fair_delhi");
  });

  it("drops accents and starts with a letter", () => {
    expect(leadSourceKeyFor("Café Référence")).toBe("cafe_reference");
    expect(leadSourceKeyFor("2027 expo")).toBe("source_2027_expo");
  });

  it("keeps a key within 64 characters", () => {
    expect(leadSourceKeyFor("word ".repeat(40)).length).toBeLessThanOrEqual(64);
  });
});

describe("reference data requests", () => {
  it("refuses a lead source name with no letters or digits", () => {
    expect(leadSourceCreateRequest.safeParse({ name: "— —" }).success).toBe(false);
    expect(leadSourceCreateRequest.safeParse({ name: "Referral" }).success).toBe(true);
  });

  it("needs something to change", () => {
    expect(leadSourceUpdateRequest.safeParse({}).success).toBe(false);
    expect(serviceTypeUpdateRequest.safeParse({}).success).toBe(false);
    expect(serviceTypeUpdateRequest.safeParse({ chargeable: false }).success).toBe(true);
    expect(serviceTypeUpdateRequest.safeParse({ chargeable: true, extra: 1 }).success).toBe(false);
  });
});
