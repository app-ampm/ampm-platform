import type { SupplierContract } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { HT, inr, SA } from "./budget-suite.js";
import { HOTEL, startContracts, TODAY, type ContractsSuite } from "./contracts-suite.js";

const ENQUIRIES = "/consultancy-admin/enquiries";
const MILESTONES = "/consultancy-admin/booking-milestones";

/**
 * A wedding's contract with a hotel and the enquiry behind it (Flow 2, AC-05.6, D-324): signing one makes the
 * enquiry's "Contract signed" step done, which its confirmation waits for, and ending it takes that back.
 */
describe("A hotel's contract and its enquiry (e2e)", () => {
  let contracts: ContractsSuite;

  beforeAll(async () => {
    contracts = await startContracts("E2E-HotelContract");
  });
  afterAll(async () => contracts.suite.close());

  /** A wedding with an open enquiry at the suite's hotel, and a contract with that hotel. */
  const booking = async (name: string) => {
    const { projectId, enquiryId } = await contracts.suite.offer(name);
    const hotelId = await contracts.hotel(projectId);
    const supplier = { party: "hotel", hotelId };
    const contract = await contracts.write(projectId, { title: "Rooms", supplier });
    return { projectId, enquiryId, supplier, contract };
  };
  const steps = async (enquiryId: string) => {
    const rows = await contracts.suite.prisma.bookingMilestone.findMany({
      where: { enquiryId, milestoneType: "contract_signed" },
      orderBy: { createdAt: "asc" },
      select: { id: true, status: true, contractId: true, documentId: true, projectId: true },
    });
    return rows;
  };
  const step = async (enquiryId: string): Promise<string> => {
    const body = { enquiryId, milestoneType: "contract_signed" };
    return (await contracts.suite.call(HT, "post", MILESTONES, body)).body.data.id;
  };
  const confirm = (enquiryId: string) =>
    contracts.suite.call(HT, "patch", `${ENQUIRIES}/${enquiryId}/status`, {
      status: "confirmed",
      outcome: null,
      summary: null,
    });

  it("finds the enquiry by itself, and is one of the wedding’s hotels alone", async () => {
    const { projectId, enquiryId, contract } = await booking("Finds");
    expect(contract).toMatchObject<Partial<SupplierContract>>({ party: "hotel", enquiryId });
    const { id: hotelId } = await contracts.suite.prisma.hotel.findFirstOrThrow({
      where: { slug: { not: HOTEL } },
      select: { id: true },
    });
    const body = { title: "Rooms", supplier: { party: "hotel", hotelId }, cost: inr(1) };
    const elsewhere = await contracts.at(SA, "post", projectId, "suppliers", "", body);
    expect(elsewhere.status).toBe(400);
  });

  it("makes the step done when it is signed, and the enquiry can then be confirmed (AC-05.6)", async () => {
    const { projectId, enquiryId, contract } = await booking("Confirms");
    const waiting = await step(enquiryId);
    const booked = { enquiryId, milestoneType: "confirmed" };
    const { id } = (await contracts.suite.call(HT, "post", MILESTONES, booked)).body.data;
    await contracts.suite.call(HT, "patch", `${MILESTONES}/${id}/status`, { status: "done" });
    const data = { status: "client_decision" } as const;
    await contracts.suite.prisma.hotelEnquiry.update({ where: { id: enquiryId }, data });
    expect((await confirm(enquiryId)).status).toBe(409);

    await contracts.sign(projectId, contract.id);
    expect(await steps(enquiryId)).toEqual([
      { id: waiting, status: "done", contractId: contract.id, documentId: null, projectId },
    ]);
    const confirmed = await confirm(enquiryId);
    expect(confirmed.status, JSON.stringify(confirmed.body)).toBe(200);
  });

  it("adds the step when the enquiry had none, and tells the client nothing of the contract", async () => {
    const { projectId, enquiryId, contract } = await booking("Adds");
    const kiara = await contracts.suite.family("adds-k", projectId);
    await contracts.sign(projectId, contract.id);
    expect(await steps(enquiryId)).toMatchObject([{ status: "done", contractId: contract.id }]);
    const seen = await contracts.suite.call(
      kiara.subject,
      "get",
      `/consultancy/enquiries/${enquiryId}/milestones`,
    );
    const said = JSON.stringify(seen.body);
    expect(said).not.toContain(contract.id);
    expect(said).not.toContain("contractId");
  });

  it("calls the step off when it is ended, unless another signed contract still stands", async () => {
    const { projectId, enquiryId, supplier, contract } = await booking("Ends");
    const second = await contracts.write(projectId, { title: "More rooms", supplier });
    await contracts.sign(projectId, contract.id);
    await contracts.sign(projectId, second.id);
    const [done] = await steps(enquiryId);
    expect(done).toMatchObject({ contractId: contract.id });

    const why = { to: "terminated", reason: "Rewritten" };
    await contracts.move(projectId, contract.id, why);
    expect(await steps(enquiryId)).toMatchObject([
      { id: done?.id, status: "done", contractId: second.id },
    ]);
    await contracts.move(projectId, second.id, why);
    expect(await steps(enquiryId)).toMatchObject([{ id: done?.id, status: "cancelled" }]);
  });

  it("stands behind a step done with the paper on it, and leaves it standing when it ends", async () => {
    const { projectId, enquiryId, contract } = await booking("Paper");
    const id = await step(enquiryId);
    const { prisma } = contracts.suite;
    await contracts.attach(projectId, contract.id);
    const { documentId } = await prisma.contract.findUniqueOrThrow({
      where: { id: contract.id },
      select: { documentId: true },
    });
    // As the interim upload left it (D-132).
    await prisma.bookingMilestone.update({
      where: { id },
      data: { status: "done", documentId, completedAt: new Date() },
    });
    await contracts.move(projectId, contract.id, { to: "signed", signedAt: TODAY });
    expect(await steps(enquiryId)).toMatchObject([{ id, contractId: contract.id, documentId }]);
    const why = { to: "terminated", reason: "The family chose another hotel" };
    await contracts.move(projectId, contract.id, why);
    expect(await steps(enquiryId)).toMatchObject([{ id, status: "done", contractId: null }]);
  });

  it("is never named on a step by hand", async () => {
    const { enquiryId, contract } = await booking("ByHand");
    const named = { enquiryId, milestoneType: "contract_signed", contractId: contract.id };
    expect((await contracts.suite.call(SA, "post", MILESTONES, named)).status).toBe(400);
    const id = await step(enquiryId);
    const change = { contractId: contract.id };
    expect((await contracts.suite.call(SA, "patch", `${MILESTONES}/${id}`, change)).status).toBe(
      400,
    );
    expect(await steps(enquiryId)).toMatchObject([{ status: "pending", contractId: null }]);
  });
});
