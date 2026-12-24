import { describe, expect, it } from "vitest";

import {
  issuedInvoiceRequest,
  issuedInvoiceUpdateRequest,
  milestoneCreateRequest,
  milestoneUpdateRequest,
} from "./wedding-payments";
import { weddingBillRequest, weddingBillUpdateRequest } from "./wedding-bills";

const inr = (minor: number) => ({ minor, currency: "INR" as const });
const PRINTED = { number: "AMPM/26-27/0217", issueDate: "2027-01-05", dueDate: "2027-01-15" };
const HOTEL = { party: "hotel", hotelId: "018f4b1e-7c1a-7a3b-8a55-0f1d2c3b4a59" };

describe("a payment milestone", () => {
  it("may be only a name, for the rest that the final account settles", () => {
    expect(milestoneCreateRequest.parse({ name: " The rest " })).toEqual({
      name: "The rest",
      amount: null,
      dueDate: null,
    });
  });

  it("asks for more than nothing", () => {
    expect(milestoneCreateRequest.safeParse({ name: "Second", amount: inr(0) }).success).toBe(
      false,
    );
  });

  it("is changed by the fields sent alone", () => {
    expect(milestoneUpdateRequest.parse({ dueDate: null })).toEqual({ dueDate: null });
    expect(milestoneUpdateRequest.safeParse({}).success).toBe(false);
  });
});

describe.each([
  ["an invoice of AMPM's", issuedInvoiceRequest, { ...PRINTED, amount: inr(100) }],
  ["a bill", weddingBillRequest, { ...PRINTED, cost: inr(100), supplier: HOTEL }],
])("%s", (_name, request, terms) => {
  it("keeps what is printed on it, and no note until there is one", () => {
    expect(request.parse(terms)).toMatchObject({ ...PRINTED, internalNotes: null });
    for (const missing of Object.keys(terms)) {
      expect(request.safeParse({ ...terms, [missing]: undefined }).success, missing).toBe(false);
    }
  });

  it("is due on its own date or after it", () => {
    expect(request.safeParse({ ...terms, dueDate: PRINTED.issueDate }).success).toBe(true);
    const early = request.safeParse({ ...terms, dueDate: "2027-01-04" });
    expect(early.error?.issues[0]).toMatchObject({
      path: ["dueDate"],
      message: "It can’t be due before its own date",
    });
  });
});

it("a change of an invoice or a bill changes something, and keeps its days in order", () => {
  for (const request of [issuedInvoiceUpdateRequest, weddingBillUpdateRequest]) {
    expect(request.safeParse({}).success).toBe(false);
    expect(request.parse({ dueDate: "2027-01-04" })).toEqual({ dueDate: "2027-01-04" });
    const both = { issueDate: "2027-01-05", dueDate: "2027-01-04" };
    expect(request.safeParse(both).success).toBe(false);
  }
});
