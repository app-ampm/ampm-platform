import { describe, expect, it } from "vitest";

import { MAX_BUDGET_AMOUNT } from "./budget";
import { isContractSigned } from "./contract-status";
import {
  CONTRACT_DAYS_MESSAGE,
  clientContractCreateRequest,
  clientContractUpdateRequest,
  contractMoveRequest,
  supplierContractCreateRequest,
  supplierContractUpdateRequest,
} from "./contracts";

const HOTEL = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const OPTION = "0192f3a0-7d3e-7b1a-9c2f-0000000000c1";
const LINE = "0192f3a0-7d3e-7b1a-9c2f-0000000000b1";
const inr = (minor: number) => ({ minor, currency: "INR" });
const messages = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map(({ message }) => message);

describe("a contract with a hotel or a vendor", () => {
  const contract = {
    title: "Rooms and the sangeet",
    supplier: { party: "hotel", hotelId: HOTEL },
    cost: inr(100),
  };

  it("needs a name, who it is with and what it costs, and takes the rest later", () => {
    expect(supplierContractCreateRequest.parse(contract)).toEqual({
      ...contract,
      startDate: null,
      endDate: null,
      internalNotes: null,
      lineIds: [],
    });
  });

  it("names a hotel by its record, a vendor of the wedding by its own, and anybody else by name", () => {
    const named = (supplier: object) =>
      supplierContractCreateRequest.safeParse({ ...contract, supplier }).success;
    expect(named({ party: "vendor", name: "Marigold Décor" })).toBe(true);
    expect(named({ party: "vendor", name: "  " })).toBe(false);
    expect(named({ party: "vendor", optionId: OPTION })).toBe(true);
    expect(named({ party: "vendor", optionId: OPTION, name: "Marigold Décor" })).toBe(false);
    expect(named({ party: "vendor", hotelId: HOTEL })).toBe(false);
    expect(named({ party: "hotel", hotelId: HOTEL, name: "The Fort" })).toBe(false);
    expect(named({ party: "client" })).toBe(false);
  });

  it("says what is missing beside the name of a vendor on no list", () => {
    const { error } = supplierContractCreateRequest.safeParse({
      ...contract,
      supplier: { party: "vendor", name: " " },
    });
    expect(error?.issues.map(({ path, message }) => [path.join("."), message])).toEqual([
      ["supplier.name", "Say who the vendor is"],
    ]);
  });

  it("does not end before it starts, and takes one day on its own", () => {
    const days = (change: object) => supplierContractUpdateRequest.safeParse(change);
    expect(messages(days({ startDate: "2027-11-22", endDate: "2027-11-20" }))).toEqual([
      CONTRACT_DAYS_MESSAGE,
    ]);
    expect(days({ startDate: "2027-11-20", endDate: "2027-11-20" }).success).toBe(true);
    expect(days({ endDate: "2027-11-20" }).success).toBe(true);
  });

  it("holds an amount from nothing up to the most a budget line does", () => {
    const costing = (minor: number) =>
      supplierContractUpdateRequest.safeParse({ cost: inr(minor) }).success;
    expect([0, MAX_BUDGET_AMOUNT].map(costing)).toEqual([true, true]);
    expect([-1, MAX_BUDGET_AMOUNT + 1].map(costing)).toEqual([false, false]);
  });

  it("covers each line once", () => {
    expect(messages(supplierContractUpdateRequest.safeParse({ lineIds: [LINE, LINE] }))).toEqual([
      "Each line once",
    ]);
  });
});

describe("a contract with the client", () => {
  it("has an amount of the client’s, and no supplier, cost or lines to it", () => {
    const contract = { title: "Our planning fee", amount: inr(100) };
    expect(clientContractCreateRequest.safeParse(contract).success).toBe(true);
    for (const extra of [
      { cost: inr(1) },
      { lineIds: [LINE] },
      { supplier: { party: "client" } },
    ]) {
      expect(clientContractCreateRequest.safeParse({ ...contract, ...extra }).success).toBe(false);
    }
  });

  it("is changed by the fields sent alone, an emptied note being none", () => {
    expect(clientContractUpdateRequest.parse({ internalNotes: " " })).toEqual({
      internalNotes: null,
    });
    expect(messages(clientContractUpdateRequest.safeParse({}))).toEqual(["Nothing to change"]);
  });
});

describe("moving a contract on", () => {
  it("says when it was signed, and why it ends", () => {
    const moves = (move: object) => contractMoveRequest.safeParse(move).success;
    expect(moves({ to: "sent" })).toBe(true);
    expect(moves({ to: "signed" })).toBe(false);
    expect(moves({ to: "signed", signedAt: "2027-01-10" })).toBe(true);
    expect(moves({ to: "terminated", reason: " " })).toBe(false);
    expect(moves({ to: "terminated", reason: "The hotel closed" })).toBe(true);
    expect(moves({ to: "draft" })).toBe(false);
  });

  it("binds both sides from the signing until it is ended", () => {
    const statuses = ["draft", "sent", "signed", "active", "completed", "terminated"] as const;
    expect(statuses.filter(isContractSigned)).toEqual(["signed", "active", "completed"]);
  });
});
