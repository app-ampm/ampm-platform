import { describe, expect, it } from "vitest";

import { accessHelpRequest, indianPhone, leadCreateRequest, leadEnquiryRequest } from "./leads.js";

describe("indianPhone", () => {
  it("normalises Indian formats to E.164 with a +91 default", () => {
    expect(indianPhone.parse("9876543210")).toBe("+919876543210");
    expect(indianPhone.parse("09876543210")).toBe("+919876543210");
    expect(indianPhone.parse("+91 98765 43210")).toBe("+919876543210");
    expect(indianPhone.parse("(0)98765-43210")).toBe("+919876543210");
    expect(indianPhone.parse("919876543210")).toBe("+919876543210");
  });

  it("accepts a valid non-Indian E.164 number unchanged", () => {
    expect(indianPhone.parse("+14155552671")).toBe("+14155552671");
  });

  it("rejects what is not a phone number", () => {
    expect(indianPhone.safeParse("12345").success).toBe(false);
    expect(indianPhone.safeParse("not a phone").success).toBe(false);
  });
});

describe("leadEnquiryRequest", () => {
  const base = { name: "Alice", email: "alice@example.com" };

  it("needs the email, with a mobile or without one, and names that field alone (AC-01.3)", () => {
    for (const given of [{}, { email: "" }, { phone: "9876543210" }]) {
      const issues = leadEnquiryRequest.safeParse({ name: "Alice", ...given }).error?.issues;
      expect(issues?.map(({ path, message }) => [path.join("."), message])).toEqual([
        ["email", "Enter a full email address, such as name@email.com"],
      ]);
    }
  });

  it("takes the email alone, or a mobile beside it, which it normalises", () => {
    expect(leadEnquiryRequest.parse(base).phone).toBeUndefined();
    expect(leadEnquiryRequest.parse({ ...base, phone: "9876543210" }).phone).toBe("+919876543210");
  });

  it("lowercases the email and defaults consent to false", () => {
    const result = leadEnquiryRequest.parse({ name: "Alice", email: "ALICE@Example.com" });
    expect(result.email).toBe("alice@example.com");
    expect(result.consentMarketing).toBe(false);
  });

  it("rejects a tentative date range that runs backwards", () => {
    const result = leadEnquiryRequest.safeParse({
      ...base,
      tentativeDateFrom: "2027-02-01",
      tentativeDateTo: "2027-01-01",
    });
    expect(result.success).toBe(false);
  });

  it("says what is wrong in plain words, as the form prints it", () => {
    const messages = (input: object) =>
      leadEnquiryRequest.safeParse(input).error?.issues.map(({ message }) => message);
    expect(messages({ ...base, name: "" })).toEqual(["Enter your name"]);
    expect(messages({ name: "Alice", email: "alice@" })).toEqual([
      "Enter a full email address, such as name@email.com",
    ]);
    for (const guestEstimate of [Number.NaN, 1.5, -4]) {
      expect(messages({ ...base, guestEstimate })).toContain("Enter a whole number, such as 250");
    }
    const long = { ...base, name: "a".repeat(256), requirements: "a".repeat(10_001) };
    for (const message of messages(long) ?? []) expect(message).toMatch(/^This is too long;/);
  });

  it("rejects a malformed email", () => {
    expect(leadEnquiryRequest.safeParse({ name: "Alice", email: "not-an-email" }).success).toBe(
      false,
    );
  });
});

describe("accessHelpRequest (AUTH-04, D-230)", () => {
  const base = { name: "Priya", email: " Priya@Example.com ", message: "I cannot sign in" };

  it("takes a name, an email to answer at and the message, the email tidied", () => {
    expect(accessHelpRequest.parse(base).email).toBe("priya@example.com");
  });

  it("needs the email and a message, and takes nothing else", () => {
    expect(accessHelpRequest.safeParse({ ...base, email: undefined }).success).toBe(false);
    expect(accessHelpRequest.safeParse({ ...base, message: "  " }).success).toBe(false);
    expect(accessHelpRequest.safeParse({ ...base, source: "website" }).success).toBe(false);
  });
});

describe("leadCreateRequest", () => {
  it("still takes a call that left only a number, and needs one of the two (AC-01.4)", () => {
    const base = { name: "Alice", source: "instagram" };
    expect(leadCreateRequest.safeParse({ ...base, phone: "9876543210" }).success).toBe(true);
    const paths = leadCreateRequest.safeParse(base).error?.issues.map(({ path }) => path.join("."));
    expect(paths).toEqual(["email", "phone"]);
  });
});
