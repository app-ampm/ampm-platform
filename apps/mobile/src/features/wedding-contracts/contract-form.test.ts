import { FLOWERS, HALL, LIGHTS, rupees } from "../wedding-budget/wedding-budget.test-utils";
import { HOTEL_ID } from "../weddings/weddings.test-utils";
import {
  checkContract,
  clientBody,
  clientChanges,
  draftFromContract,
  supplierBody,
  supplierChanges,
  type ContractDraft,
} from "./contract-form";
import { PLANNING, WITH_FLORIST, WITH_PALACE } from "./wedding-contracts.test-utils";

const faults = (draft: Partial<ContractDraft>, party: "client" | "hotel" | "vendor") =>
  Object.fromEntries(
    Object.entries(checkContract({ ...draftFromContract(party), ...draft }, party)).filter(
      ([, fault]) => fault !== undefined,
    ),
  );

describe("the checks on a contract", () => {
  it("asks for who it is with, what it is for and the amount", () => {
    expect(Object.keys(faults({}, "client"))).toEqual(["title", "amount"]);
    expect(faults({}, "hotel")).toMatchObject({ hotelId: "Choose the hotel" });
    expect(faults({ vendorName: "  " }, "vendor")).toMatchObject({
      vendorName: "Say who the vendor is",
    });
  });

  it("lets the days be left out, but not end before they start", () => {
    const fine = { title: "Planning", amount: "2400000" };
    expect(faults(fine, "client")).toEqual({});
    expect(faults({ ...fine, startDate: "2027-02-12" }, "client")).toEqual({});
    const backwards = { ...fine, startDate: "2027-02-14", endDate: "2027-02-12" };
    expect(faults(backwards, "client")).toEqual({ endDate: "It can’t end before it starts" });
  });
});

describe("what a contract sends", () => {
  it("is the client's amount, and who a supplier is", () => {
    expect(clientBody(draftFromContract(PLANNING))).toEqual({
      title: "Planning the wedding",
      startDate: null,
      endDate: null,
      internalNotes: null,
      amount: rupees(2_400_000),
    });
    expect(supplierBody(draftFromContract(WITH_PALACE), "hotel")).toMatchObject({
      supplier: { party: "hotel", hotelId: HOTEL_ID },
      cost: rupees(820_000),
      lineIds: [HALL.id],
    });
    expect(supplierBody(draftFromContract(WITH_FLORIST), "vendor").supplier).toEqual({
      party: "vendor",
      name: "Marigold Lane",
    });
  });

  it("is only what an edit changed, and lines ticked in another order are no change", () => {
    const client = { ...draftFromContract(PLANNING), amount: "2500000", notes: " Half now " };
    expect(clientChanges(client, PLANNING)).toEqual({
      amount: rupees(2_500_000),
      internalNotes: "Half now",
    });
    const both = { ...WITH_FLORIST, lines: [FLOWERS, LIGHTS] };
    const draft = { ...draftFromContract(both), lineIds: [LIGHTS.id, FLOWERS.id] };
    expect(supplierChanges(draft, both, "vendor")).toEqual({});
    expect(supplierChanges({ ...draft, lineIds: [] }, both, "vendor")).toEqual({ lineIds: [] });
  });
});
