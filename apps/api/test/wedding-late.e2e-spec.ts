import { indiaDate, type LateWedding, type WeddingLate } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startVendorDelivery, type VendorDeliverySuite } from "./vendor-delivery-suite.js";
import { FA, inr, PM, SA } from "./budget-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

/** A day on India's calendar, so many days from today. */
const dayIn = (days: number): string => indiaDate(new Date(), days).toISOString().slice(0, 10);
const NOTHING = { tasks: null, payments: null, vendors: null };

/** What is late on the weddings (TW-01, TW-32, AC-29.4, D-340): each part for the roles that read it, and no other. */
describe("What is late (e2e)", () => {
  let delivery: VendorDeliverySuite;
  let soon: string;
  let far: string;
  let vc: string;
  const task: Record<string, string> = {};

  const ok = async (sent: ReturnType<VendorDeliverySuite["suite"]["call"]>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  /** Gives a task out and lets its day pass: a day that has passed can't be given. */
  const lateTask = async (projectId: string, title: string, days: number, owner = PM) => {
    const { suite } = delivery;
    const ownerUserId = await suite.userId(owner);
    const { id } = await ok(suite.call(SA, "post", "/tasks", { title, projectId, ownerUserId }));
    const dueDate = new Date(`${dayIn(-days)}T00:00:00.000Z`);
    await suite.prisma.task.update({ where: { id }, data: { dueDate } });
    task[title] = id;
    return id;
  };
  const milestone = (projectId: string, body: object) =>
    ok(delivery.suite.call(FA, "post", `${WEDDINGS}/${projectId}/payments/milestones`, body));
  const late = async (subject: string, projectId: string): Promise<WeddingLate> =>
    ok(delivery.suite.call(subject, "get", `${WEDDINGS}/${projectId}/late`));
  /** This suite's weddings with something late, among whatever else the database holds. */
  const everywhere = async (subject: string): Promise<LateWedding[]> => {
    const { items } = await ok(delivery.suite.call(subject, "get", "/projects-admin/late"));
    return items.filter(({ wedding }: LateWedding) => wedding.id === soon || wedding.id === far);
  };

  beforeAll(async () => {
    delivery = await startVendorDelivery("E2E-Late");
    const { options, suite } = delivery;
    soon = await options.wedding("Soon", { dateFrom: dayIn(20), dateTo: dayIn(22) });
    far = await options.wedding("Far", { dateFrom: dayIn(90), dateTo: dayIn(92) });
    vc = (await suite.staff("late-vc", "vendor_coordinator", soon)).subject;
  });
  afterAll(async () => delivery.suite.close());

  it("has nothing on a wedding where nothing is late", async () => {
    expect(await late(SA, soon)).toEqual(NOTHING);
    expect(await everywhere(SA)).toEqual([]);
  });

  it("counts the tasks nobody finished in time, and names the one that waited longest", async () => {
    await lateTask(soon, "Book the tasting", 2);
    await lateTask(soon, "Confirm the mandap", 4);
    const done = await lateTask(soon, "Print the cards", 6);
    await ok(delivery.suite.call(PM, "post", `/tasks/${done}/status`, { status: "in_progress" }));
    await ok(delivery.suite.call(PM, "post", `/tasks/${done}/status`, { status: "completed" }));
    const ownerUserId = await delivery.suite.userId(PM);
    const today = { title: "Ring the caterer", projectId: soon, ownerUserId, dueDate: dayIn(0) };
    await ok(delivery.suite.call(SA, "post", "/tasks", today));
    const { tasks } = await late(PM, soon);
    expect(tasks).toEqual({
      count: 2,
      oldest: { id: task["Confirm the mandap"], title: "Confirm the mandap", dueDate: dayIn(-4) },
    });
  });

  it("adds up what the family has not paid in time, less what it paid", async () => {
    await milestone(soon, { name: "To hold your dates", amount: inr(900), dueDate: dayIn(-9) });
    await milestone(soon, { name: "The second part", amount: inr(500), dueDate: dayIn(-3) });
    await milestone(soon, { name: "The rest", amount: null, dueDate: dayIn(-1) });
    await milestone(soon, { name: "Not yet", amount: inr(70), dueDate: dayIn(0) });
    const paid = await milestone(soon, { name: "Paid", amount: inr(50), dueDate: dayIn(-8) });
    const idOf = (name: string) =>
      paid.milestones.find((row: { name: string }) => row.name === name).id;
    const receive = async (name: string, minor: number) => {
      const body = { amount: inr(minor), paidOn: dayIn(0), method: "bank_transfer" };
      const path = `${WEDDINGS}/${soon}/payments/milestones/${idOf(name)}/received`;
      const sent = { ...body, reference: `late-${name.length}-${minor}` };
      await ok(delivery.suite.call(FA, "post", path, sent));
    };
    await receive("Paid", 50);
    await receive("To hold your dates", 200);
    const { payments } = await late(FA, soon);
    expect(payments).toEqual({
      count: 3,
      owed: inr(1_200),
      oldest: {
        id: idOf("To hold your dates"),
        name: "To hold your dates",
        dueDate: dayIn(-9),
        saysPaid: false,
      },
    });
    // A family says so of what it was asked for, so the part has its invoice by then.
    const saidPaidBy = await delivery.suite.userId(PM);
    const said = { status: "invoiced", saidPaidAt: new Date(), saidPaidBy } as const;
    await delivery.suite.prisma.paymentMilestone.update({
      where: { id: idOf("To hold your dates") },
      data: said,
    });
    expect((await late(FA, soon)).payments?.oldest.saysPaid).toBe(true);
  });

  it("names the work nobody has signed for once its day is near, until somebody signs", async () => {
    const { options } = delivery;
    const family = await options.approver("late-family", soon, far);
    const mehendi = await options.event(soon, "Mehendi", dayIn(21));
    const hired = await delivery.hired(soon, family, "Raga Sound");
    await options.sent(soon, "Lotus Films", { functionId: mehendi });
    await options.sent(soon, "Marigold Films", { functionId: mehendi });
    // The same on a wedding three months away is not late yet.
    await delivery.hired(far, family, "Tara Lights");
    const works = async () =>
      (await late(vc, soon)).vendors?.map(({ function: event, vendor, day }) => ({
        event,
        vendor: vendor?.name.replace("E2E-Late ", "") ?? null,
        day,
      }));
    const open = { event: "Mehendi", vendor: null, day: dayIn(21) };
    expect(await works()).toEqual([{ event: null, vendor: "Raga Sound", day: dayIn(20) }, open]);
    expect((await late(SA, far)).vendors).toBeNull();
    const { id } = await delivery.contract(hired);
    await ok(delivery.sign(hired, id));
    expect(await works()).toEqual([open]);
  });

  it("goes by how early AMPM wants a vendor to have signed", async () => {
    const { suite } = delivery;
    const key = "/admin/configurations/vendors.confirmation";
    await ok(suite.call(SA, "put", key, { value: { daysBefore: 100 } }));
    expect((await late(SA, far)).vendors).toHaveLength(1);
    await ok(suite.call(SA, "put", key, { value: { daysBefore: 5 } }));
    expect((await late(SA, soon)).vendors).toBeNull();
    await ok(suite.call(SA, "put", key, { value: { daysBefore: 30 } }));
  });

  it("shows each role only the parts it reads, of the weddings it opens", async () => {
    const { suite } = delivery;
    const shown = async (subject: string) => {
      const parts = await late(subject, soon);
      return Object.entries(parts)
        .filter(([, part]) => part !== null)
        .map(([key]) => key);
    };
    expect(await shown(SA)).toEqual(["tasks", "payments", "vendors"]);
    expect(await shown(PM)).toEqual(["tasks", "payments", "vendors"]);
    // The Vendor Coordinator on the wedding reads its tasks, and none of what the family pays.
    expect(await shown(vc)).toEqual(["tasks", "vendors"]);
    // Finance and Sales read their own tasks only, and Sales no vendor of a wedding.
    expect(await shown(FA)).toEqual(["payments", "vendors"]);
    const sales = await suite.staff("late-sm", "sales");
    expect(await shown(sales.subject)).toEqual(["payments"]);
    // The hotel team opens the wedding and has nothing late on it.
    const hotels = await suite.staff("late-ht", "hotel_team");
    expect(await shown(hotels.subject)).toEqual([]);
    const hospitality = await suite.staff("late-hl", "hospitality", soon);
    expect(await shown(hospitality.subject)).toEqual(["tasks", "vendors"]);
  });

  it("is a wedding that isn't there to whoever is not on it, and no page for the family", async () => {
    const { suite, options } = delivery;
    const other = await suite.staff("late-pm", "project_manager", far);
    const off = await suite.staff("late-vc-off", "vendor_coordinator");
    for (const subject of [other.subject, off.subject]) {
      expect((await suite.call(subject, "get", `${WEDDINGS}/${soon}/late`)).status).toBe(404);
      expect(await everywhere(subject)).toEqual([]);
    }
    const family = await options.approver("late-uncle", soon);
    for (const path of ["/projects-admin/late", `${WEDDINGS}/${soon}/late`]) {
      expect((await suite.call(family.subject, "get", path)).status).toBe(404);
    }
  });

  it("lists every wedding with something late, the soonest first, and none that rests", async () => {
    const { suite } = delivery;
    await lateTask(far, "Choose the hall", 1);
    const items = await everywhere(PM);
    expect(items.map(({ wedding }) => wedding.id)).toEqual([soon, far]);
    const { wedding, ...parts } = items[0] as LateWedding;
    expect(wedding).toMatchObject({ dateFrom: dayIn(20), dateTo: dayIn(22) });
    expect(parts).toEqual(await late(PM, soon));
    expect(items[1]).toMatchObject({ tasks: { count: 1 }, payments: null, vendors: null });
    const hold = { reason: "The family asked for a month" };
    await ok(suite.call(PM, "post", `${WEDDINGS}/${far}/hold`, hold));
    expect((await everywhere(PM)).map((item) => item.wedding.id)).toEqual([soon]);
    expect(await late(PM, far)).toEqual(NOTHING);
    await ok(suite.call(PM, "post", `${WEDDINGS}/${far}/resume`));
    expect(await everywhere(PM)).toHaveLength(2);
  });

  it("is not there while weddings are switched off", async () => {
    await delivery.suite.switchTo(false);
    for (const path of ["/projects-admin/late", `${WEDDINGS}/${soon}/late`]) {
      expect((await delivery.suite.call(SA, "get", path)).status).toBe(404);
    }
    await delivery.suite.switchTo(true);
  });
});
