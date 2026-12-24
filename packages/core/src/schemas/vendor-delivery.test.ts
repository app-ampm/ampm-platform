import { describe, expect, it } from "vitest";

import {
  isDeliverableLate,
  VENDOR_WORK_AT_ONCE,
  vendorDeliverableCreateRequest,
  vendorDeliverableMoveRequest,
  vendorDeliverableUpdateRequest,
  vendorFinishFault,
  vendorWeddingItem,
  vendorWorkQuery,
} from "./vendor-delivery";
import { canVendorInvoice, isVendorGoingAhead, vendorAssignmentStatus } from "./vendor-options";

const A = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const B = "0192f3a0-7d3e-7b1a-9c2f-0000000000b1";
const inr = (minor: number) => ({ minor, currency: "INR" });

describe("something a vendor brings", () => {
  it("needs a name, and takes the rest later", () => {
    expect(vendorDeliverableCreateRequest.parse({ title: " The mandap " })).toEqual({
      title: "The mandap",
      functionId: null,
      dueDate: null,
      dueTime: null,
      notes: null,
    });
    expect(vendorDeliverableCreateRequest.safeParse({ title: " " }).success).toBe(false);
  });

  it("has no time without its day", () => {
    const { error } = vendorDeliverableCreateRequest.safeParse({
      title: "Lamps",
      dueTime: "14:00",
    });
    expect(error?.issues[0]?.path).toEqual(["dueDate"]);
    const timed = { title: "Lamps", dueDate: "2027-11-20", dueTime: "14:00" };
    expect(vendorDeliverableCreateRequest.safeParse(timed).success).toBe(true);
    expect(vendorDeliverableUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("is sent back with what to put right", () => {
    expect(vendorDeliverableMoveRequest.safeParse({ to: "rejected" }).success).toBe(false);
    expect(vendorDeliverableMoveRequest.safeParse({ to: "rejected", reason: " " }).success).toBe(
      false,
    );
    expect(
      vendorDeliverableMoveRequest.safeParse({ to: "rejected", reason: "Two lamps are broken" })
        .success,
    ).toBe(true);
    expect(vendorDeliverableMoveRequest.safeParse({ to: "pending" }).success).toBe(false);
  });

  it("is late once its day in India has gone and it has not come", () => {
    const now = new Date("2027-11-20T19:00:00.000Z"); // 21 November in India
    const due = (dueDate: string | null, status: "pending" | "rejected" | "delivered") =>
      isDeliverableLate({ dueDate, status }, now);
    expect(due("2027-11-20", "pending")).toBe(true);
    expect(due("2027-11-20", "rejected")).toBe(true);
    expect(due("2027-11-20", "delivered")).toBe(false);
    expect(due("2027-11-21", "pending")).toBe(false);
    expect(due(null, "pending")).toBe(false);
  });
});

describe("whether a vendor is finished", () => {
  it("needs something it brought, all of it accepted, and a signed contract", () => {
    expect(vendorFinishFault("delivering", [])).toMatch(/Add what they bring/);
    expect(vendorFinishFault("delivering", ["accepted", "delivered"])).toMatch(/^One of/);
    expect(vendorFinishFault("delivering", ["pending", "rejected"])).toMatch(/^2 of/);
    expect(vendorFinishFault("selected", ["accepted"])).toBe("Their contract isn’t signed yet");
    expect(vendorFinishFault("delivering", ["accepted", "accepted"])).toBeNull();
  });

  it("is said once, and never of one that is off the wedding", () => {
    expect(vendorFinishFault("completed", ["accepted"])).toBe("They are finished already");
    expect(vendorFinishFault("cancelled", ["accepted"])).toBe("They are off the wedding");
  });
});

describe("which vendors AMPM has papers with", () => {
  it("writes contracts with those the family goes ahead with, and takes invoices after that too", () => {
    const { options } = vendorAssignmentStatus;
    expect(options.filter(isVendorGoingAhead)).toEqual(["selected", "contracted", "delivering"]);
    expect(options.filter((status) => !canVendorInvoice(status))).toEqual([
      "option",
      "shortlisted",
      "declined",
    ]);
  });

  it("gives each reader of a vendor’s weddings no more than their part", () => {
    const wedding = {
      id: A,
      wedding: { id: B, name: "Rhea & Aarav" },
      category: { id: B, name: "Décor" },
      function: null,
      from: "2027-11-20",
      to: "2027-11-22",
      status: "contracted",
      isPresented: true,
    };
    const contracted = { ...wedding, contract: "signed", cost: inr(100) };
    expect(vendorWeddingItem.parse(wedding)).toEqual(wedding);
    expect(vendorWeddingItem.parse(contracted)).toEqual(contracted);
    expect(vendorWeddingItem.parse({ ...contracted, paid: inr(0) })).toHaveProperty("paid");
    expect(vendorWeddingItem.safeParse({ ...wedding, paid: inr(0) }).success).toBe(false);
  });
});

describe("the vendors a list asks about", () => {
  it("reads each once, and no more than a page of them", () => {
    expect(vendorWorkQuery.parse({ ids: `${A},${B},${A}` })).toEqual({ ids: [A, B] });
    expect(vendorWorkQuery.safeParse({ ids: "" }).success).toBe(false);
    expect(vendorWorkQuery.safeParse({ ids: "somebody" }).success).toBe(false);
    const many = Array.from(
      { length: VENDOR_WORK_AT_ONCE + 1 },
      (_, index) => `0192f3a0-7d3e-7b1a-9c2f-${String(index).padStart(12, "0")}`,
    );
    expect(vendorWorkQuery.safeParse({ ids: many.join(",") }).success).toBe(false);
  });
});
