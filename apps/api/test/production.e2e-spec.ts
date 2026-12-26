import type { ProductionItemCreateInput } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, NOBODY } from "./functions-suite.js";
import { startProduction, type ProductionSuite } from "./production-suite.js";
import type { WeddingDaySuite } from "./wedding-day-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const ADMIN = "local:admin";

/** What a function's stage needs, and the check it answers (TW-64, AC-13.4, D-405). */
describe("What a stage needs (e2e)", () => {
  let day: WeddingDaySuite;
  let hospitality: Login;
  let creative: Login;
  let id: string;
  let act: ProductionSuite["act"];
  let thing: ProductionSuite["thing"];
  let thingOf: ProductionSuite["thingOf"];
  let move: ProductionSuite["move"];

  beforeAll(async () => {
    const production = await startProduction("E2E-Production");
    ({ day, hospitality, creative, act, thing, thingOf, move } = production);
    id = production.stage.projectId;
  });
  afterAll(async () => day.suite.close());

  describe("a thing that answers a check (AC-13.4)", () => {
    it("ticks the check once it is tested, with itself as what shows it, and opens it again", async () => {
      const wedding = await day.dayWedding("E2E-Production Power", hospitality);
      const [checks] = await day.startChecks(wedding.projectId);
      const check = checks?.checks?.find(({ title }) => title.includes("generator"));
      if (!check) throw new Error("AMPM's list has no generator on it");
      const body = { checkId: check.id };
      const item = await thing(body, wedding);
      const standing = async () =>
        (await day.checks(wedding.projectId)).find((row) => row.id === check.id);

      await move(wedding, item.id, "installed");
      expect(await standing()).toMatchObject({ status: "pending", doneWith: null });
      await move(wedding, item.id, "tested");
      expect(await standing()).toMatchObject({
        status: "done",
        doneWith: "Generator, 62 kVA",
        doneBy: expect.stringContaining("hl"),
      });
      const audits = await auditsOf(day.suite, check.id);
      expect(audits.at(-1)).toMatchObject({
        afterJson: { status: "done", tested: "Generator, 62 kVA" },
      });

      await move(wedding, item.id, "installed");
      expect(await standing()).toMatchObject({ status: "pending", doneWith: null, doneBy: null });
    });

    it("waits for everything behind the check, and is not opened by taking a stage down", async () => {
      const wedding = await day.dayWedding("E2E-Production Two", hospitality);
      await day.startChecks(wedding.projectId);
      const [check] = await day.checks(wedding.projectId);
      const checkId = check?.id ?? NOBODY;
      const on = { checkId };
      const one = await thing(on, wedding);
      const two = await thing({ ...on, description: "Spare generator" }, wedding);
      const status = async () => (await day.checks(wedding.projectId))[0]?.status;
      await move(wedding, one.id, "tested");
      expect(await status()).toBe("pending");
      await move(wedding, two.id, "tested");
      expect(await status()).toBe("done");
      await move(wedding, one.id, "struck");
      await move(wedding, two.id, "struck");
      expect(await status()).toBe("done");
    });

    it("never opens a check somebody marked by hand", async () => {
      const wedding = await day.dayWedding("E2E-Production Hand", hospitality);
      await day.startChecks(wedding.projectId);
      await day.finishChecks(wedding.projectId);
      const [check] = await day.checks(wedding.projectId);
      const on = { checkId: check?.id ?? NOBODY };
      const item = await thing(on, wedding);
      await move(wedding, item.id, "tested");
      await move(wedding, item.id, "delivered");
      expect((await day.checks(wedding.projectId))[0]).toMatchObject({
        status: "done",
        doneWith: null,
      });
    });

    it("takes only a check of the same function, and somebody who reads it", async () => {
      const wedding = await day.dayWedding("E2E-Production Else");
      await day.startChecks(wedding.projectId);
      const [other] = await day.checks(wedding.projectId);
      const post = (extra: Partial<ProductionItemCreateInput>) =>
        day.on(PM, "post", id, "/production/items", thingOf(extra));
      const elsewhere = await post({ checkId: other?.id ?? NOBODY });
      expect([elsewhere.status, Object.keys(faultsOf(elsewhere))]).toEqual([400, ["checkId"]]);
      const stranger = await post({ ownerId: day.rsvp.userId });
      expect([stranger.status, Object.keys(faultsOf(stranger))]).toEqual([400, ["ownerId"]]);
      const optionId = await day.vendorOn(id, "Not chosen", "option");
      const unchosen = await post({ vendorOptionId: optionId });
      expect([unchosen.status, Object.keys(faultsOf(unchosen))]).toEqual([400, ["vendorOptionId"]]);
    });
  });

  it("offers people and vendors to those who may choose them", async () => {
    const optionId = await day.vendorOn(id, "Studio Light");
    const { people, vendors: offered } = (await day.on(PM, "get", id, "/production")).body.data;
    expect(people).toContainEqual({ id: hospitality.userId, name: expect.any(String) });
    expect(people.map((person: { id: string }) => person.id)).not.toContain(day.rsvp.userId);
    expect(offered).toContainEqual({
      optionId,
      name: "E2E-Production Studio Light",
      category: expect.any(String),
    });
    const reader = (await day.on(creative.subject, "get", id, "/production")).body.data;
    expect([reader.people, reader.vendors]).toEqual([[], []]);
  });

  it("gives whoever runs the wedding a look at the checks and the stage when the day moves", async () => {
    const wedding = await day.dayWedding("E2E-Production Moved", hospitality);
    await day.startChecks(wedding.projectId);
    await thing({}, wedding);
    await act({}, wedding);
    const path = `/functions/${wedding.functionId}`;
    const moved = await day.on(PM, "patch", wedding.projectId, path, {
      functionDate: `${YEAR}-11-22`,
    });
    expect(moved.status, JSON.stringify(moved.body)).toBe(200);
    const steps = await day.suite.prisma.taskStep.findMany({
      where: { task: { projectId: wedding.projectId } },
      select: { title: true },
    });
    const titles = steps.map(({ title }) => title);
    expect(titles).toContainEqual(expect.stringMatching(/^Checks: \d+ before the /));
    expect(titles).toContainEqual(expect.stringMatching(/^Stage of the .+: 1 act and 1 thing$/));
  });

  it("is not there while the wedding day is switched off", async () => {
    await day.weddingDay(false);
    expect((await day.on(PM, "get", id, "/production")).status).toBe(404);
    expect((await day.on(ADMIN, "get", id, "/production/artists/fees")).status).toBe(404);
    await day.weddingDay(true);
  });
});
