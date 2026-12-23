import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA } from "./budget-suite.js";
import { PAPER, startContracts, TODAY, type ContractsSuite } from "./contracts-suite.js";
import type { Login } from "./weddings-suite.js";

/**
 * A wedding's contracts (phase 2 slice 3c, D-324): written, signed with their paper, and ended, and what each
 * of those does to the lines of the budget they pay for.
 */
describe("A wedding's contracts (e2e)", () => {
  let contracts: ContractsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    contracts = await startContracts("E2E-Contracts");
    id = await contracts.suite.wedding("Kapoor");
    kiara = await contracts.suite.approver("contracts-k", id);
  });
  afterAll(async () => contracts.suite.close());

  const refused = async (sent: ReturnType<ContractsSuite["at"]>) => {
    const { status, body } = await sent;
    return [status, body.error?.message ?? body.error?.details];
  };
  const change = (contractId: string, body: object) =>
    contracts.at(FA, "patch", id, "suppliers", `/${contractId}`, body);
  const vendorLine = (extra?: object) =>
    contracts.budget.add(id, { side: "vendor", estimate: inr(100_000), ...extra });

  describe("one with a vendor", () => {
    it("is written with what it costs and which lines it pays for, and is a draft", async () => {
      const line = await vendorLine();
      const contract = await contracts.write(id, {
        lineIds: [line.id],
        startDate: "2027-11-18",
        endDate: "2027-11-23",
        internalNotes: "They want half before",
      });
      expect(contract).toMatchObject({
        party: "vendor",
        supplier: { hotelId: null, name: "Marigold Décor" },
        cost: inr(80_000),
        startDate: "2027-11-18",
        endDate: "2027-11-23",
        status: "draft",
        signedAt: null,
        file: null,
        enquiryId: null,
        internalNotes: "They want half before",
        lines: [{ id: line.id, title: "Flowers", status: "draft" }],
      });
      expect(await contracts.budget.line(id, line.id)).toMatchObject({
        contract: { id: contract.id, supplierName: "Marigold Décor", status: "draft" },
      });
    });

    it("changes until it is signed: the fields sent alone, and nothing that makes no sense", async () => {
      const contract = await contracts.write(id, { startDate: "2027-11-18" });
      const cheaper = await change(contract.id, { cost: inr(70_000) });
      expect(cheaper.body.data).toMatchObject({ cost: inr(70_000), title: contract.title });
      expect((await change(contract.id, { endDate: "2027-11-17" })).status).toBe(400);
      const hotelId = await contracts.hotel(id);
      const other = { supplier: { party: "hotel", hotelId } };
      expect((await change(contract.id, other)).status).toBe(409);
    });

    it("pays only for lines of its own side, each on one contract at a time", async () => {
      const [line, rooms] = [await vendorLine(), await contracts.budget.add(id, { side: "hotel" })];
      const first = await contracts.write(id, { lineIds: [line.id] });
      const second = await contracts.write(id);
      expect((await change(second.id, { lineIds: [rooms.id] })).status).toBe(404);
      expect((await change(second.id, { lineIds: [line.id] })).status).toBe(409);
      expect((await change(first.id, { lineIds: [] })).body.data.lines).toEqual([]);
      expect((await change(second.id, { lineIds: [line.id] })).status).toBe(200);

      const path = `/lines/${line.id}`;
      const moved = await contracts.budget.at(PM, "patch", id, path, { side: "hotel" });
      expect(moved.status).toBe(409);
      expect((await contracts.budget.at(SA, "delete", id, path)).status).toBeLessThan(300);
      expect((await contracts.read(id, second.id)).lines).toEqual([]);
    });
  });

  describe("signing one", () => {
    it("needs its paper, a day that has come, and the family’s yes to every line", async () => {
      const line = await vendorLine({ title: "Mandap" });
      const contract = await contracts.write(id, { lineIds: [line.id] });
      const signing = { to: "signed", signedAt: TODAY };
      expect(await refused(contracts.move(id, contract.id, signing))).toEqual([
        409,
        "Attach the signed contract first, and then mark it signed",
      ]);
      expect((await contracts.attach(id, contract.id)).status).toBe(200);
      const tomorrow = new Date(Date.parse(TODAY) + 86_400_000).toISOString().slice(0, 10);
      const early = await contracts.move(id, contract.id, { to: "signed", signedAt: tomorrow });
      expect(early.status).toBe(400);
      expect(await refused(contracts.move(id, contract.id, signing))).toEqual([
        409,
        expect.stringContaining("“Mandap”"),
      ]);
      expect(await contracts.read(id, contract.id)).toMatchObject({ status: "draft" });
    });

    it("commits its lines and settles its terms, until it is ended for a reason", async () => {
      const line = await vendorLine({ title: "Lights" });
      await contracts.budget.settle(id, line, kiara);
      const contract = await contracts.write(id, { lineIds: [line.id] });
      await contracts.sign(id, contract.id);
      const signed = await contracts.read(id, contract.id);
      expect(signed).toMatchObject({
        status: "signed",
        signedAt: TODAY,
        file: { versionNumber: 1 },
        lines: [{ status: "committed" }],
      });

      expect((await change(contract.id, { cost: inr(1) })).status).toBe(409);
      expect((await change(contract.id, { internalNotes: "Paid half" })).status).toBe(200);
      const path = `/lines/${line.id}`;
      const dearer = { estimate: inr(120_000) };
      expect((await contracts.budget.at(PM, "patch", id, path, dearer)).status).toBe(409);
      expect((await contracts.budget.ask(id, [line.id])).status).toBe(409);
      const theirs = await contracts.budget.theirs(kiara, id);
      expect(JSON.stringify(theirs)).not.toContain("Marigold");

      expect((await contracts.move(id, contract.id, { to: "active" })).status).toBe(200);
      expect((await contracts.move(id, contract.id, { to: "terminated" })).status).toBe(400);
      const why = { to: "terminated", reason: "They closed down" };
      expect((await contracts.move(id, contract.id, why)).body.data).toMatchObject({
        status: "terminated",
        endReason: "They closed down",
        lines: [],
      });
      expect(await contracts.budget.line(id, line.id)).toMatchObject({
        status: "approved",
        contract: null,
      });
      for (const move of [{ to: "signed", signedAt: TODAY }, { to: "active" }, why]) {
        expect((await contracts.move(id, contract.id, move)).status).toBe(409);
      }
      expect((await change(contract.id, { internalNotes: "No" })).status).toBe(409);
      expect((await contracts.attach(id, contract.id)).status).toBe(409);
    });

    it("takes a line on afterwards only once the family said yes, and binds it at once", async () => {
      const contract = await contracts.write(id);
      await contracts.sign(id, contract.id);
      const line = await vendorLine({ title: "Extra garlands" });
      expect((await change(contract.id, { lineIds: [line.id] })).status).toBe(409);
      await contracts.budget.settle(id, line, kiara);
      const { body } = await change(contract.id, { lineIds: [line.id] });
      expect(body.data.lines).toMatchObject([{ id: line.id, status: "committed" }]);
      expect((await change(contract.id, { lineIds: [] })).body.data.lines).toEqual([]);
      expect(await contracts.budget.line(id, line.id)).toMatchObject({ status: "approved" });
    });
  });

  describe("its paper", () => {
    it("is opened through a link of 15 minutes, and a new one is its next version", async () => {
      const contract = await contracts.write(id);
      expect((await contracts.link(PM, id, contract.id)).status).toBe(404);
      await contracts.attach(id, contract.id);
      const link = await contracts.link(FA, id, contract.id);
      expect(link.status, JSON.stringify(link.body)).toBe(201);
      const opened = await contracts.open(link.body.data);
      expect([opened.status, Buffer.from(opened.body).equals(PAPER)]).toEqual([200, true]);
      const again = Buffer.concat([PAPER, Buffer.from("% countersigned\n")]);
      const { body } = await contracts.attach(id, contract.id, "suppliers", again);
      expect(body.data.file).toMatchObject({ versionNumber: 2 });
      const text = Buffer.from("just some words");
      expect((await contracts.attach(id, contract.id, "suppliers", text)).status).toBe(415);
    });

    it("of a hotel or a vendor is never filed under the client’s account", async () => {
      const [theirs, ours] = [await contracts.writeForClient(id), await contracts.write(id)];
      await contracts.attach(id, theirs.id, "client");
      await contracts.attach(id, ours.id);
      const filed = await contracts.suite.prisma.document.findMany({
        where: { ownerType: "contract", ownerId: { in: [theirs.id, ours.id] } },
        select: { ownerId: true, accountId: true, projectId: true },
      });
      const { accountId } = contracts.suite;
      expect(new Map(filed.map((paper) => [paper.ownerId, paper.accountId]))).toEqual(
        new Map([
          [theirs.id, accountId],
          [ours.id, null],
        ]),
      );
      expect(filed.every(({ projectId }) => projectId === id)).toBe(true);
    });
  });

  it("keeps the client’s own contract apart, at what the client pays", async () => {
    const contract = await contracts.writeForClient(id);
    expect(contract).toMatchObject({
      party: "client",
      client: { id: contracts.suite.accountId },
      amount: inr(900_000),
      status: "draft",
    });
    // Each kind is found under its own address alone.
    const elsewhere = `/${contract.id}`;
    const change = { title: "Another name" };
    const asSupplier = contracts.at(FA, "patch", id, "suppliers", elsewhere, change);
    expect((await asSupplier).status).toBe(404);
    await contracts.sign(id, contract.id, "client");
    const { items } = (await contracts.at(FA, "get", id, "client")).body.data;
    expect(items.find((row: { id: string }) => row.id === contract.id)).toMatchObject({
      status: "signed",
      signedAt: TODAY,
    });
  });

  it("audits every change with its wedding, and never the paper’s bytes", async () => {
    const contract = await contracts.write(id);
    await contracts.sign(id, contract.id);
    await contracts.move(id, contract.id, { to: "completed" });
    const rows = await contracts.suite.prisma.auditEvent.findMany({
      where: { entityType: "contract", entityId: contract.id },
      orderBy: { id: "asc" },
      select: { action: true, projectId: true, afterJson: true },
    });
    expect(rows.map(({ action }) => action)).toEqual(["create", "update", "update", "update"]);
    expect(rows.every(({ projectId }) => projectId === id)).toBe(true);
    expect(rows.at(-1)?.afterJson).toMatchObject({ status: "completed" });
  });

  it("is nowhere while the workspace is switched off, and still on a closed wedding", async () => {
    const closed = await contracts.suite.wedding("Closed");
    const contract = await contracts.write(closed);
    const status = { status: "closed", closedAt: new Date() } as const;
    await contracts.suite.prisma.weddingProject.update({ where: { id: closed }, data: status });
    expect((await contracts.at(SA, "get", closed, "suppliers")).body.data.items).toHaveLength(1);
    expect((await contracts.move(closed, contract.id, { to: "sent" })).status).toBe(409);
    expect((await contracts.attach(closed, contract.id)).status).toBe(409);
    await contracts.suite.switchTo(false);
    for (const who of [SA, HT]) {
      expect((await contracts.at(who, "get", id, "suppliers")).status).toBe(404);
    }
    await contracts.suite.switchTo(true);
  });
});
