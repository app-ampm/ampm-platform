import type { ProductionItemCreateInput } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf, NOBODY } from "./functions-suite.js";
import { startProduction, type ProductionSuite, type Stage } from "./production-suite.js";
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

  describe("somebody who looks after every wedding's stage, and isn't on this one (D-448)", () => {
    const put = (who: Login, on: Stage, itemId: string, body: object) =>
      day.on(who.subject, "put", on.projectId, `/production/items/${itemId}/status`, body);

    it("changes what is on the list, and neither reads the checks nor links one", async () => {
      const outsider = await day.suite.staff("vc-out", "vendor_coordinator");
      const { subject } = outsider;
      const on = await day.dayWedding("Outside", hospitality);
      await day.startChecks(on.projectId);
      const [check] = await day.checks(on.projectId);
      const checkId = check?.id ?? NOBODY;
      expect((await day.on(subject, "get", on.projectId, "/readiness")).status).toBe(404);
      const seen = (await day.on(subject, "get", on.projectId, "/production")).body.data;
      expect([seen.people, seen.functions[0].checks]).toEqual([[], []]);
      const post = (body: Partial<ProductionItemCreateInput>) =>
        day.on(subject, "post", on.projectId, "/production/items", thingOf(body, on));
      const words = "Somebody who marks this wedding’s checks says which one it stands behind";
      for (const asked of [checkId, NOBODY]) {
        const res = await post({ checkId: asked });
        expect([res.status, faultsOf(res)], asked).toEqual([400, { checkId: words }]);
      }
      const added = await post({});
      expect(added.status, JSON.stringify(added.body)).toBe(201);
      const [item] = added.body.data.functions[0].items;
      const path = `/production/items/${item.id}`;
      expect((await put(outsider, on, item.id, { status: "tested", version: 1 })).status).toBe(200);
      const linked = await day.on(subject, "patch", on.projectId, path, { checkId });
      expect([linked.status, faultsOf(linked)]).toEqual([400, { checkId: words }]);
      const by = hospitality.subject;
      expect((await day.on(by, "patch", on.projectId, path, { checkId })).status).toBe(200);
      expect((await day.checks(on.projectId))[0]).toMatchObject({ status: "done" });
    });

    it("moves a thing as far as no check of the wedding changes by it", async () => {
      const outsider = await day.suite.staff("vc-far", "vendor_coordinator");
      const on = await day.dayWedding("Afar", hospitality);
      await day.startChecks(on.projectId);
      const [check] = await day.checks(on.projectId);
      const { id } = await thing({ checkId: check?.id ?? NOBODY }, on);
      const standing = async () => (await day.checks(on.projectId))[0]?.status;
      const refused = [403, expect.stringContaining("one of the wedding’s checks")];
      const moved = async (status: string) => {
        const { version } = await day.suite.prisma.productionItem.findUniqueOrThrow({
          where: { id },
        });
        const res = await put(outsider, on, id, { status, version });
        return [res.status, res.status === 200 ? null : messageOf(res)];
      };
      expect(await moved("installed")).toEqual([200, null]);
      expect(await moved("tested")).toEqual(refused);
      expect(await standing()).toBe("pending");
      await move(on, id, "tested");
      expect(await standing()).toBe("done");
      expect(await moved("installed")).toEqual(refused);
      expect(await standing()).toBe("done");
      expect(await moved("struck")).toEqual([200, null]);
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
