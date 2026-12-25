import { describe, expect, it } from "vitest";

import { plainHeader } from "./import-columns.js";
import { isIdentityColumn, LEFT_OUT, withoutAadhaar } from "./import-identity.js";

/** Made up, each with a right check digit; 2345 6789 0124 is the one UIDAI's own examples use. */
const AADHAAR = ["2345 6789 0124", "499118665246", "9999-4105-7058"];

describe("isIdentityColumn (AC-35.4)", () => {
  it.each([
    "Aadhaar",
    "Aadhar No.",
    "ADHAR CARD",
    "आधार",
    "UID",
    "Passport Number",
    "PAN",
    "Pan card no",
    "Voter ID",
    "Driving Licence",
    "DL No",
    "ID proof",
    "Govt. ID",
    "Photo ID",
  ])("knows %s by its header, whatever is in it", (header) => {
    expect(isIdentityColumn(plainHeader(header), [])).toBe(true);
  });

  it.each([
    "Name",
    "Email ID",
    "Mail id no",
    "Company",
    "Food",
    "Japan",
    "Spanish",
    "Side",
    "Kids",
    "",
  ])("takes %s for no paper", (header) => {
    expect(isIdentityColumn(plainHeader(header), ["Kabir", "Ishita"])).toBe(false);
  });

  it("knows the numbers without a header that says so", () => {
    expect(isIdentityColumn("document", AADHAAR)).toBe(true);
    expect(isIdentityColumn("no", ["ABCDE1234F", "PQRST9876Z", "none"])).toBe(true);
    expect(isIdentityColumn("no", ["K1234567", "M7654321"])).toBe(true);
  });

  it("does not take mobiles for papers, with their country code or without", () => {
    const mobiles = Array.from({ length: 200 }, (_, at) => String(919_810_011_223 + at * 7));
    expect(isIdentityColumn("number", mobiles)).toBe(false);
    expect(isIdentityColumn("number", ["9810011223", "9810011224"])).toBe(false);
  });
});

describe("withoutAadhaar", () => {
  it.each(AADHAAR)("takes %s out of a remark", (number) => {
    expect(withoutAadhaar(`Aadhaar ${number}, veg`)).toBe(`Aadhaar ${LEFT_OUT}, veg`);
  });

  it.each(["Call 919810011223", "Room 1234 5678 9012", "+91 98100 11223", "12345678901234567890"])(
    "leaves %s as it is",
    (text) => {
      expect(withoutAadhaar(text)).toBe(text);
    },
  );
});
