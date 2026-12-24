import { describe, expect, it } from "vitest";

import { bankDetailsPolicy, payToOf } from "./bank-details.js";

const WHOLE = {
  accountName: "AMPM Sample Account",
  bankName: "Sample Bank",
  accountNumber: "000000000000",
  ifsc: "SMPL0000000",
};

describe("AMPM's bank account (finance.bank_details, D-326)", () => {
  it("is empty until AMPM fills it in, and a family is then told of none", () => {
    const empty = bankDetailsPolicy.parse({});
    expect(Object.values(empty)).toEqual([null, null, null, null]);
    expect(payToOf(empty)).toBeNull();
  });

  it("takes the numbers as they are printed", () => {
    const typed = { ...WHOLE, accountNumber: "0000 0000-0000", ifsc: "smpl 0000 000" };
    expect(payToOf(bankDetailsPolicy.parse(typed))).toEqual(WHOLE);
  });

  it("is all four parts or none, and names each one that is missing", () => {
    const parsed = bankDetailsPolicy.safeParse({ ...WHOLE, bankName: null, ifsc: null });
    expect(parsed.error?.issues.map(({ path }) => path[0])).toEqual(["bankName", "ifsc"]);
  });

  it.each([
    ["accountNumber", "12345"],
    ["accountNumber", "ABCDEFGHIJ"],
    ["ifsc", "SMPL1000000"],
    ["ifsc", "SMPL000000"],
  ])("refuses a %s of %s", (part, typed) => {
    expect(bankDetailsPolicy.safeParse({ ...WHOLE, [part]: typed }).success).toBe(false);
  });
});
