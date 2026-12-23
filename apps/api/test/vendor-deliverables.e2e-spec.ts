import type { VendorDelivery } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, DAY, faultsOf, NOBODY } from "./functions-suite.js";
import {
  startVendorDelivery,
  type Hired,
  type VendorDeliverySuite,
} from "./vendor-delivery-suite.js";
import { CLIENT, FA, HT, PM, SA } from "./vendors-suite.js";
import type { Login } from "./weddings-suite.js";

const REASON = "Two spreads are missing";

/** What a vendor brings to a wedding, who moves it on, and when the vendor is finished (TW-63, D-335). */
describe("What a wedding's vendor brings (e2e)", () => {
  let delivery: VendorDeliverySuite;
  let id: string;
  let kiara: Login;
  let hospitality: string;
  let creative: string;

  beforeAll(async () => {
    delivery = await startVendorDelivery("E2E-Brings");
    id = await delivery.options.wedding("Brings");
    kiara = await delivery.options.approver("brings-k", id);
    ({ subject: hospitality } = await delivery.suite.staff("hl", "hospitality", id));
    ({ subject: creative } = await delivery.suite.staff("cd", "creative", id));
  });
  afterAll(async () => delivery.suite.close());

  const hired = (name: string) => delivery.hired(id, kiara, name);
  const add = (on: Hired, body: object, subject = delivery.vc) =>
    delivery.at(subject, "post", on, "/deliverables", body);
  const one = async (on: Hired, deliverableId: string) => {
    const found = (await delivery.list(on)).items.find((item) => item.id === deliverableId);
    if (!found) throw new Error("they bring no such thing");
    return found;
  };

  it("is listed from the family's yes on, the soonest due first", async () => {
    const waiting = await delivery.options.sent(id, "Waiting");
    const early = { projectId: id, optionId: waiting.id, vendorId: waiting.vendor.id };
    const refused = await add(early, { title: "The album" });
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toBe("The family hasn’t chosen them yet");

    const on = await hired("Listed");
    const functionId = await delivery.options.event(id, "Sangeet");
    await delivery.brings(on, { title: "Prints", notes: "  Forty of them  " });
    await delivery.brings(on, { title: "The film", dueDate: "2031-03-02" });
    const first = { dueDate: "2031-03-02", dueTime: "18:30", functionId };
    await delivery.brings(on, { title: "Same-day edit", ...first });
    const { items, finished } = await delivery.list(on);
    expect(items.map(({ title }) => title)).toEqual(["Same-day edit", "The film", "Prints"]);
    expect(finished).toBeNull();
    expect(items[0]).toMatchObject({
      status: "pending",
      dueTime: "18:30",
      function: { id: functionId, functionDate: DAY },
      delivered: null,
      accepted: null,
      toPutRight: null,
    });
    expect(items[2]).toMatchObject({ notes: "Forty of them", function: null, dueDate: null });
  });

  it("takes a function of the wedding alone, and no time without its day", async () => {
    const on = await hired("Faults");
    const elsewhere = await delivery.options.event(
      await delivery.options.wedding("Brings elsewhere"),
      "Haldi",
    );
    const other = await add(on, { title: "Lights", functionId: elsewhere });
    expect(other.status).toBe(400);
    expect(faultsOf(other)).toHaveProperty("functionId");
    expect((await add(on, { title: "Lights", dueTime: "10:00" })).status).toBe(400);
    expect((await add(on, { title: " " })).status).toBe(400);

    const lights = await delivery.brings(on, {
      title: "Lights",
      dueDate: "2031-03-01",
      dueTime: "10:00",
    });
    const path = `/deliverables/${lights.id}`;
    const dayless = await delivery.at(delivery.vc, "patch", on, path, { dueDate: null });
    expect(dayless.status).toBe(400);
    expect(faultsOf(dayless)).toEqual({ dueDate: "Choose a day too" });
    const both = { dueDate: null, dueTime: null, title: "Fairy lights" };
    expect((await delivery.at(PM, "patch", on, path, both)).status).toBe(200);
    expect(await one(on, lights.id)).toMatchObject(both);
    const missing = `/deliverables/${NOBODY}`;
    expect((await delivery.at(PM, "patch", on, missing, both)).status).toBe(404);
  });

  it("is seen in by the team, and accepted or sent back by the Project Manager alone", async () => {
    const on = await hired("Moves");
    const { id: album } = await delivery.brings(on);
    const move = async (subject: string, body: object) =>
      (await delivery.move(on, album, body, subject)).status;
    expect(await move(PM, { to: "accepted" }), "not here yet").toBe(409);
    expect(await move(hospitality, { to: "in_progress" })).toBe(403);
    expect(await move(delivery.vc, { to: "in_progress" })).toBe(200);
    expect(await move(hospitality, { to: "delivered" })).toBe(200);
    const came = await one(on, album);
    const { userId } = await delivery.suite.staff("hl2", "hospitality", id);
    expect(came).toMatchObject({ status: "delivered", accepted: null });
    expect(came.delivered?.by.id).not.toBe(userId);

    for (const subject of [delivery.vc, SA, hospitality]) {
      expect(await move(subject, { to: "accepted" }), subject).toBe(403);
    }
    expect(await move(PM, { to: "rejected" }), "no reason").toBe(400);
    expect(await move(PM, { to: "rejected", reason: REASON })).toBe(200);
    expect(await one(on, album)).toMatchObject({ status: "rejected", toPutRight: REASON });
    expect(await move(hospitality, { to: "delivered" })).toBe(200);
    expect(await move(PM, { to: "accepted" })).toBe(200);
    expect(await one(on, album)).toMatchObject({
      status: "accepted",
      toPutRight: null,
      accepted: { by: { id: await delivery.suite.userId(PM) } },
    });
    const fixed = await delivery.at(PM, "patch", on, `/deliverables/${album}`, { title: "Book" });
    expect(fixed.status).toBe(409);
    const said = (await auditsOf(delivery.suite, album)).map(({ action }) => action);
    expect(said).toEqual(["create", "update", "update", "update", "update", "approve"]);
  });

  it("belongs to who has a part in it: nobody else reads or writes it", async () => {
    const on = await hired("Readers");
    const { id: album } = await delivery.brings(on);
    const read = async (subject: string) =>
      (await delivery.at(subject, "get", on, "/deliverables")).status;
    for (const subject of [SA, PM, delivery.vc, hospitality, creative]) {
      expect(await read(subject), subject).toBe(200);
    }
    expect(await read(FA)).toBe(403);
    for (const subject of [HT, CLIENT, kiara.subject]) {
      expect(await read(subject), subject).not.toBe(200);
    }
    const stranger = await delivery.suite.staff("pm-out", "project_manager");
    expect(await read(stranger.subject)).toBe(404);
    expect((await delivery.move(on, album, { to: "delivered" }, stranger.subject)).status).toBe(
      404,
    );
    expect((await add(on, { title: "Mine" }, creative)).status).toBe(403);
    for (const subject of [FA, hospitality]) {
      expect((await add(on, { title: "Mine" }, subject)).status, subject).toBe(404);
    }
    const path = `/deliverables/${album}`;
    expect((await delivery.at(hospitality, "patch", on, path, { title: "Mine" })).status).toBe(404);
    for (const subject of [PM, delivery.vc]) {
      expect((await delivery.at(subject, "delete", on, path)).status, subject).toBe(403);
    }
    expect((await delivery.at(SA, "delete", on, path)).status).toBe(200);
    expect((await delivery.list(on)).items).toEqual([]);
    expect((await delivery.at(SA, "delete", on, path)).status).toBe(404);
    // Nothing of it is in what the family reads of its vendors.
    const theirs = await delivery.options.theirs(kiara, id);
    expect(JSON.stringify(theirs)).not.toMatch(/deliver|finished|shareContact/i);
  });

  it("moves the vendor on once its contract is signed, and finishes it once all is accepted", async () => {
    const on = await hired("Finished");
    const finish = (subject = PM) => delivery.at(subject, "post", on, "/finish");
    const faultOf = async () => {
      const res = await finish();
      expect(res.status).toBe(409);
      return res.body.error.message as string;
    };
    const { id: album } = await delivery.brings(on);
    const { id: film } = await delivery.brings(on, { title: "The film" });
    await delivery.move(on, album, { to: "delivered" });
    expect((await delivery.standing(on)).status, "no contract yet").toBe("selected");
    const { id: contract } = await delivery.contract(on);
    expect((await delivery.sign(on, contract)).status).toBe(200);
    // Signed, and something of its work is under way already: both steps at once, each on the record.
    expect((await delivery.standing(on)).status).toBe("delivering");
    const steps = (await auditsOf(delivery.suite, on.optionId)).slice(-2);
    expect(steps.map(({ afterJson }) => afterJson)).toEqual([
      { status: "contracted" },
      { status: "delivering" },
    ]);

    expect(await faultOf()).toBe("2 of the things they bring aren’t accepted yet");
    await delivery.move(on, album, { to: "accepted" });
    expect(await faultOf()).toBe("One of the things they bring isn’t accepted yet");
    await delivery.move(on, film, { to: "delivered" });
    await delivery.move(on, film, { to: "accepted" });
    for (const subject of [SA, delivery.vc]) expect((await finish(subject)).status).toBe(403);
    const done = await finish();
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    const { finished } = done.body.data as VendorDelivery;
    expect(finished?.by.id).toBe(await delivery.suite.userId(PM));
    expect((await delivery.standing(on)).status).toBe("completed");
    expect(await faultOf()).toBe("They are finished already");
    expect((await add(on, { title: "More" })).status).toBe(409);
    expect((await delivery.move(on, film, { to: "rejected", reason: REASON })).status).toBe(409);
    expect(
      (await delivery.options.theirs(kiara, id)).find((item) => item.id === on.optionId),
    ).toMatchObject({ standing: "booked" });
  });

  it("is there only while the weddings are switched on", async () => {
    const on = await hired("Switch");
    await delivery.suite.switchTo(false);
    try {
      expect((await delivery.at(SA, "get", on, "/deliverables")).status).toBe(404);
      expect((await delivery.at(PM, "post", on, "/finish")).status).toBe(404);
    } finally {
      await delivery.suite.switchTo(true);
    }
  });
});
