import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SAMPLE_WEDDING, restoreSampleWedding } from "../src/modules/demo/sample-wedding.js";
import { inr, PM, SA } from "./budget-suite.js";
import { startPayments, type PaymentsSuite } from "./payments-suite.js";
import type { Login } from "./weddings-suite.js";

const VIEW = "/admin/configurations/budget.family_view";

/** The PDF a family keeps of its budget (CP-24, D-326), and what R7 lets it see of the plan. */
describe("A family's budget statement (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-Statement");
    id = await payments.suite.wedding("Kapoor");
    kiara = await payments.suite.approver("sta-k", id);
  });
  afterAll(async () => {
    await shows(true);
    await payments.suite.close();
  });

  const shows = async (showsPlanned: boolean) => {
    const res = await payments.suite.call(SA, "put", VIEW, { value: { showsPlanned } });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };
  const ask = (subject: string, projectId = id) =>
    payments.suite.call(subject, "post", `/projects/weddings/${projectId}/budget/statement/link`);
  const kept = () =>
    payments.suite.prisma.document.findMany({
      where: { ownerType: "wedding_project", ownerId: id },
      orderBy: { versionNumber: "asc" },
      select: { versionNumber: true, documentType: true, visibility: true, uploadedBy: true },
    });
  const share = async (extra: object) => {
    const { contracts } = payments;
    const line = await contracts.budget.add(id, extra);
    const body = { lineIds: [line.id], clientVisible: true };
    const res = await contracts.budget.at(PM, "post", id, "/sharing", body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return line;
  };

  it("is a PDF behind a link of its own, kept once for as long as nothing changes", async () => {
    await share({ title: "Marigold canopy" });
    const first = await ask(kiara.subject);
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    const file = await request(payments.suite.app.getHttpServer())
      .get(first.body.data.url as string)
      .buffer()
      .parse((res, done) => {
        const parts: Buffer[] = [];
        res.on("data", (part: Buffer) => parts.push(part));
        res.on("end", () => done(null, Buffer.concat(parts)));
      });
    expect([file.status, file.headers["content-type"]]).toEqual([200, "application/pdf"]);
    expect((file.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");

    const again = await ask(kiara.subject);
    expect(again.body.data.url).not.toBe(first.body.data.url);
    const one = {
      versionNumber: 1,
      documentType: "budget_statement",
      visibility: "internal",
      uploadedBy: kiara.userId,
    };
    expect(await kept()).toEqual([one]);
    await share({ title: "Rose petals" });
    expect((await ask(kiara.subject)).status).toBe(201);
    expect(await kept()).toEqual([one, { ...one, versionNumber: 2 }]);
  });

  it("is not there for another family, for the team, or for a demo on its sample", async () => {
    await restoreSampleWedding(payments.suite.prisma, new Date());
    const elsewhere = await payments.suite.wedding("Elsewhere");
    const stranger = (await payments.suite.family("sta-s", elsewhere)).subject;
    for (const subject of [stranger, SA, PM]) {
      expect((await ask(subject)).status, subject).toBe(404);
    }
    expect((await ask("local:demo", SAMPLE_WEDDING.id)).status).toBe(404);
    const sample = `/projects/weddings/${SAMPLE_WEDDING.id}/payments`;
    expect((await payments.suite.call("local:demo", "get", sample)).status).toBe(404);
  });

  it("R7: keeps what is planned from the family where AMPM says so, but for what it asks them", async () => {
    const { budget } = payments.contracts;
    const agreed = await budget.add(id, { title: "Agreed", estimate: inr(700) });
    await budget.settle(id, agreed, kiara);
    const asked = await budget.add(id, { title: "Asked", estimate: inr(800) });
    expect((await budget.ask(id, [asked.id])).status).toBeLessThan(300);
    const amounts = async () => {
      const view = await budget.theirs(kiara, id);
      const lines = view.lines.map(({ title, estimate, approved }) => [
        title,
        estimate?.minor ?? null,
        approved?.minor ?? null,
      ]);
      return { showsPlanned: view.showsPlanned, planned: view.total.planned.minor, lines };
    };
    const open = await amounts();
    expect(open).toMatchObject({ showsPlanned: true, planned: 201_500 });
    await shows(false);
    const closed = await amounts();
    expect(closed).toMatchObject({ showsPlanned: false, planned: 800 });
    expect(closed.lines).toEqual([
      ["Marigold canopy", null, null],
      ["Rose petals", null, null],
      ["Agreed", null, 700],
      ["Asked", 800, null],
    ]);
    const path = `/projects/weddings/${id}/budget/lines/${agreed.id}`;
    const line = (await payments.suite.call(kiara.subject, "get", path)).body.data;
    expect(line).toMatchObject({
      showsPlanned: false,
      line: { estimate: null, approved: inr(700) },
    });
  });
});
