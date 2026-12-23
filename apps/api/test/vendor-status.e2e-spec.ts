import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, NOBODY } from "./functions-suite.js";
import { PM, SA, startVendors, VENDORS, type VendorsSuite } from "./vendors-suite.js";

/** One status for many vendors at once (TW-60, AC-23.3, phase 2 slice 4b, D-329). */
describe("One status for many vendors (e2e)", () => {
  let vendors: VendorsSuite;
  const change = (subject: string, vendorIds: readonly string[], status: string) =>
    vendors.suite.call(subject, "post", `${VENDORS}/status`, { vendorIds, status });
  const statusOf = async (id: string) => (await vendors.at(SA, "get", id)).body.data.status;

  beforeAll(async () => {
    vendors = await startVendors("E2E-Status");
  });

  afterAll(async () => {
    await vendors.suite.close();
  });

  it("changes each of them, with an audit event for each that did not stand there already", async () => {
    const [first, second, third] = [
      await vendors.add("One"),
      await vendors.add("Two", { status: "active" }),
      await vendors.add("Three", { status: "inactive" }),
    ];
    const res = await change(vendors.vc, [first.id, second.id, third.id], "inactive");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toEqual({ changed: 2 });
    for (const { id } of [first, second, third]) expect(await statusOf(id)).toBe("inactive");

    const audits = await auditsOf(vendors.suite, second.id);
    expect(audits.at(-1)).toMatchObject({
      action: "update",
      beforeJson: { status: "active" },
      afterJson: { status: "inactive" },
    });
    expect((await auditsOf(vendors.suite, third.id)).map(({ action }) => action)).toEqual([
      "create",
    ]);
  });

  it("takes on whoever AMPM had not worked with, and leaves the day of the rest", async () => {
    const fresh = await vendors.add("Fresh");
    const known = await vendors.add("Known", { status: "active" });
    await change(SA, [fresh.id, known.id], "preferred");
    const read = async (id: string) => (await vendors.at(SA, "get", id)).body.data;
    expect((await read(fresh.id)).onboardedAt).toEqual(expect.any(String));
    expect((await read(known.id)).onboardedAt).toBe(known.onboardedAt);
  });

  it("changes none of them when one is no longer on the list", async () => {
    const { id } = await vendors.add("Stays");
    const gone = await vendors.add("Gone");
    await vendors.at(vendors.vc, "delete", gone.id);
    for (const missing of [gone.id, NOBODY]) {
      expect((await change(vendors.vc, [id, missing], "blacklisted")).status).toBe(404);
    }
    expect(await statusOf(id)).toBe("prospective");
  });

  it("is for whoever changes vendors, and refuses the same one twice", async () => {
    const { id } = await vendors.add("Guarded");
    expect((await change(PM, [id], "preferred")).status).toBe(403);
    expect((await change("local:client", [id], "preferred")).status).toBe(404);
    expect((await change(vendors.vc, [id, id], "preferred")).status).toBe(400);
    expect(await statusOf(id)).toBe("prospective");
  });

  it("sets 200 in one go, well inside the thirty seconds allowed", async () => {
    const { prisma } = vendors.suite;
    const many = await prisma.vendor.createManyAndReturn({
      data: Array.from({ length: 200 }, (_, at) => ({
        name: vendors.named(`Many ${at}`),
        primaryCategoryId: vendors.category("catering"),
      })),
      select: { id: true },
    });
    const ids = many.map(({ id }) => id);
    const started = Date.now();
    const res = await change(vendors.vc, ids, "inactive");
    expect(res.body.data).toEqual({ changed: 200 });
    expect(Date.now() - started).toBeLessThan(10_000);
    const audits = await prisma.auditEvent.count({
      where: { entityType: "vendor", entityId: { in: ids } },
    });
    expect(audits).toBe(200);
  });
});
