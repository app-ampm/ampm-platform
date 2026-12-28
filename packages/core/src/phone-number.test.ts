import { describe, expect, it } from "vitest";

import { DIAL_CODES, dialCodeOf } from "./dial-codes";
import { formatPhone, phoneOf, readTypedPhone } from "./phone-number";
import { indianPhone } from "./schemas/leads";

describe("DIAL_CODES", () => {
  it("lists India first, then every country once, by name", () => {
    expect(DIAL_CODES[0]).toEqual({ iso: "IN", name: "India", code: "91" });
    expect(new Set(DIAL_CODES.map(({ iso }) => iso)).size).toBe(DIAL_CODES.length);
    expect(DIAL_CODES.every(({ iso }) => /^[A-Z]{2}$/.test(iso))).toBe(true);
    expect(DIAL_CODES.every(({ code }) => /^[1-9]\d{0,2}$/.test(code))).toBe(true);
    const names = DIAL_CODES.slice(1).map(({ name }) => name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
  });

  it("holds no code that begins with another, so a number has one country code", () => {
    const codes = [...new Set(DIAL_CODES.map(({ code }) => code))];
    const nested = codes.filter((one) => codes.some((o) => o !== one && one.startsWith(o)));
    expect(nested).toEqual([]);
  });

  it("reads names with spaces, and falls back to India", () => {
    expect(dialCodeOf("AE")).toBe("971");
    expect(DIAL_CODES.find(({ iso }) => iso === "AE")?.name).toBe("United Arab Emirates");
    expect(dialCodeOf("??")).toBe("91");
  });
});

describe("phoneOf", () => {
  it.each([
    ["GB", "07911 123456", "+447911123456"],
    ["AE", "050 123 4567", "+971501234567"],
    ["US", "(415) 555-2671", "+14155552671"],
    ["IT", "06 1234 5678", "+390612345678"],
    ["IN", "98765 43210", "+919876543210"],
    ["IN", "098765 43210", "+919876543210"],
    ["IN", "+1 415 555 2671", "+14155552671"],
    ["GB", "+91 98765 43210", "+919876543210"],
    ["IN", "0044 7911 123456", "+447911123456"],
    ["GB", "447911 123456", "+447911123456"],
    ["AE", "971 50 123 4567", "+971501234567"],
    ["US", "1 415 555 2671", "+14155552671"],
    // Brazil's own area code 55 is no country code.
    ["BR", "55 91234 5678", "+5555912345678"],
  ])("reads %s %s as %s", (iso, typed, stored) => {
    expect(indianPhone.parse(phoneOf(iso, typed))).toBe(stored);
  });

  it("never turns a foreign number into an Indian one", () => {
    expect(indianPhone.parse(phoneOf("US", "4155552671"))).toBe("+14155552671");
  });

  it("leaves an empty field empty, and refuses a number that is too short", () => {
    expect(phoneOf("GB", "  ")).toBe("");
    expect(indianPhone.safeParse(phoneOf("GB", "123")).success).toBe(false);
    expect(indianPhone.safeParse(phoneOf("IN", "+91 98765 4321")).success).toBe(false);
  });
});

describe("readTypedPhone", () => {
  it.each([
    ["IN", "+44 7911 123456", "GB", "7911 123456"],
    ["IN", "+447911123456", "GB", "7911123456"],
    ["IN", "0044 7911 123456", "GB", "7911 123456"],
    ["IN", "+1 415 555 2671", "US", "415 555 2671"],
    ["CA", "+1 416 555 0123", "CA", "416 555 0123"],
    ["GB", "+91 98765 43210", "IN", "98765 43210"],
    ["IN", "+971501234567", "AE", "501234567"],
  ])("moves %s %s to %s %s", (country, typed, to, number) => {
    expect(readTypedPhone(country, typed)).toEqual({ country: to, number });
  });

  it("leaves what carries no country's code as typed", () => {
    for (const number of ["98765 43210", "", "+", "+9", "0", "(415) 555-2671"])
      expect(readTypedPhone("IN", number)).toEqual({ country: "IN", number });
  });
});

describe("formatPhone", () => {
  it("shows a number with its country's code apart", () => {
    expect(formatPhone("+919876543210")).toBe("+91 98765 43210");
    expect(formatPhone("+447911123456")).toBe("+44 7911123456");
    expect(formatPhone("+14155552671")).toBe("+1 4155552671");
    expect(formatPhone("somebody")).toBe("somebody");
  });
});
