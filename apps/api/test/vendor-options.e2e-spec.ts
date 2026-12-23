import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, DAY, faultsOf, NOBODY } from "./functions-suite.js";
import { SCOPE, startVendorOptions, type VendorOptionsSuite } from "./vendor-options-suite.js";
import { DAYS, PM, SA } from "./vendors-suite.js";
import { WEDDINGS, YEAR } from "./weddings-suite.js";

/**
 * Offering vendors to a wedding (TW-38, AC-08.1 to AC-08.3, D-330): as many or as few as AMPM likes, with a warning
 * when one is taken on those days, and sending them to the family. What the family answers is in
 * vendor-options-answers.e2e-spec.ts, and who reads what in vendor-options-access.e2e-spec.ts.
 */
describe("Vendors offered to a wedding (e2e)", () => {
  let options: VendorOptionsSuite;

  beforeAll(async () => {
    options = await startVendorOptions("E2E-Options");
  });
  afterAll(async () => options.suite.close());

  const messageOf = (res: Awaited<ReturnType<VendorOptionsSuite["at"]>>): string =>
    res.body.error.message;

  describe("adding them", () => {
    it("takes one alone, and many at once for a function (AC-08.1, AC-08.2)", async () => {
      const id = await options.wedding("Any number");
      const sangeet = await options.event(id, "Sangeet");
      const names = ["Many A", "Many B", "Many C", "Many D", "Many E", "Many F"];
      const vendors = await Promise.all(names.map((name) => options.vendors.add(name)));
      const alone = await options.offer(id, [vendors[0]?.id ?? ""]);
      expect(alone).toHaveLength(1);
      expect(alone[0]).toMatchObject({
        vendor: { name: options.vendors.named("Many A"), status: "prospective", coverUrl: null },
        category: { id: options.vendors.category("photography") },
        function: null,
        scopeText: null,
        status: "option",
        presentedAt: null,
        answer: null,
      });
      const all = await options.offer(
        id,
        vendors.map((vendor) => vendor.id),
        { functionId: sangeet, scopeText: SCOPE },
      );
      expect(all).toHaveLength(6);
      expect(all[0]?.function).toEqual({ id: sangeet, name: "Sangeet", functionDate: DAY });
      expect(await options.list(PM, id)).toHaveLength(7);
      const [created] = await auditsOf(options.suite, all[0]?.id ?? "");
      expect(created).toMatchObject({ action: "create", projectId: id });
    });

    it("offers one that is taken on those days all the same, and warns the team (AC-08.3)", async () => {
      const id = await options.wedding("Taken");
      const says = async (name: string, status: string | null) => {
        const { id: vendorId } = await options.vendors.add(name);
        if (status) await options.vendors.says(vendorId, status);
        return vendorId;
      };
      const [booked, held, free, unasked] = [
        await says("Taken booked", "booked"),
        await says("Taken held", "tentative"),
        await says("Taken free", "available"),
        await says("Taken unasked", null),
      ];
      const res = await options.tryOffer(id, [booked, held, free, unasked]);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const warned = Object.fromEntries(
        res.body.data.items.map((item: { vendor: { id: string }; days: object }) => [
          item.vendor.id,
          item.days,
        ]),
      );
      expect(warned[booked]).toMatchObject({ ...DAYS, warnings: ["booked"] });
      expect(warned[held]).toMatchObject({ warnings: ["held"] });
      expect(warned[free]).toMatchObject({ warnings: [], availability: { status: "available" } });
      expect(warned[unasked]).toMatchObject({ warnings: ["not_asked"], availability: null });
    });

    it("warns of another wedding on the same day once that one goes ahead, and names none", async () => {
      const [one, two] = [await options.wedding("Twice A"), await options.wedding("Twice B")];
      const { id: vendorId } = await options.vendors.add("Twice");
      await options.vendors.says(vendorId, "available");
      const [sangeet, brunch] = [
        await options.event(two, "Sangeet"),
        await options.event(two, "Brunch", DAYS.to),
      ];
      const [first] = await options.offer(one, [vendorId], {
        functionId: await options.event(one, "Mehendi"),
        scopeText: SCOPE,
      });
      const [same] = await options.offer(two, [vendorId], { functionId: sangeet });
      const [other] = await options.offer(two, [vendorId], { functionId: brunch });
      const warnings = async (optionId = "") => {
        const option = await options.one(two, optionId);
        return "days" in option ? option.days.warnings : null;
      };
      expect(await warnings(same?.id)).toEqual([]);

      const kiara = await options.approver("twice-k", one);
      expect((await options.send(one, [first?.id ?? ""])).status).toBe(200);
      const yes = { decision: "selected" };
      expect((await options.answer(kiara, one, first?.id ?? "", yes)).status).toBe(200);
      expect(await warnings(same?.id)).toEqual(["another_wedding"]);
      expect(await warnings(other?.id)).toEqual([]);
      const read = await options.at(options.vc, "get", two);
      expect(JSON.stringify(read.body)).not.toContain("Twice A");
      expect(JSON.stringify(read.body)).not.toContain(one);
    });

    it("refuses one AMPM no longer uses, one that doesn't do the work, and one that isn't there", async () => {
      const id = await options.wedding("Refused");
      const no = await options.vendors.add("No", { status: "blacklisted" });
      const old = await options.vendors.add("Old", { status: "inactive" });
      const decor = options.vendors.category("decor");
      const florist = await options.vendors.add("Florist", { primaryCategoryId: decor });
      const fine = await options.vendors.add("Fine");
      for (const [vendorId, said] of [
        [no.id, "on a wedding now"],
        [old.id, "on a wedding now"],
        [florist.id, "doesn’t do this work"],
        [NOBODY, "AMPM’s list"],
      ] as const) {
        const faults = faultsOf(await options.tryOffer(id, [fine.id, vendorId]));
        expect(faults["vendorIds"]).toContain(said);
      }
      expect(
        faultsOf(await options.tryOffer(id, [fine.id], { categoryId: NOBODY })),
      ).toHaveProperty("categoryId");
      expect(await options.list(PM, id)).toEqual([]);
    });

    it("refuses another wedding's function, a cancelled one, and the same offer twice", async () => {
      const [id, other] = [await options.wedding("Functions"), await options.wedding("Elsewhere")];
      const theirs = await options.event(other, "Sangeet");
      const off = await options.event(id, "Haldi");
      const mehendi = await options.event(id, "Mehendi");
      await options.suite.call(SA, "post", `${WEDDINGS}/${id}/functions/${off}/cancel`);
      const { id: vendorId } = await options.vendors.add("Same");
      for (const functionId of [theirs, off, NOBODY]) {
        const refused = await options.tryOffer(id, [vendorId], { functionId });
        expect(faultsOf(refused), functionId).toHaveProperty("functionId");
      }
      await options.offer(id, [vendorId]);
      const twice = await options.tryOffer(id, [vendorId]);
      expect(twice.status).toBe(409);
      expect(messageOf(twice)).toContain("is offered for this already");
      const both = await Promise.all(
        [1, 2].map(() => options.tryOffer(id, [vendorId], { functionId: mehendi })),
      );
      expect(both.map(({ status }) => status).sort()).toEqual([201, 409]);
    });
  });

  describe("sending them", () => {
    it("shows the family the ones that are sent, and none before", async () => {
      const id = await options.wedding("Sent");
      const kiara = await options.approver("sent-k", id);
      const [first, second] = [
        await options.vendors.add("Sent A"),
        await options.vendors.add("Sent B"),
      ];
      const [a, b] = await options.offer(id, [first.id, second.id], { scopeText: SCOPE });
      expect(await options.theirs(kiara, id)).toEqual([]);
      const res = await options.send(id, [a?.id ?? ""]);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.data.items[0].presentedAt).toEqual(expect.any(String));
      expect((await options.theirs(kiara, id)).map((option) => option.id)).toEqual([a?.id]);
      expect((await auditsOf(options.suite, a?.id ?? "")).at(-1)?.action).toBe("share");

      const again = await options.send(id, [a?.id ?? "", b?.id ?? ""]);
      expect(again.status).toBe(409);
      expect(messageOf(again)).toContain("has seen");
      expect(await options.theirs(kiara, id)).toHaveLength(1);
    });

    it("will not send what nobody can answer, what says nothing, or for a function that is off", async () => {
      const id = await options.wedding("Not yet");
      const haldi = await options.event(id, "Haldi");
      const { id: vendorId } = await options.vendors.add("Not yet");
      const [bare] = await options.offer(id, [vendorId]);
      const [off] = await options.offer(id, [vendorId], { functionId: haldi, scopeText: SCOPE });
      const nobody = await options.send(id, [bare?.id ?? ""]);
      expect(nobody.status).toBe(409);
      expect(messageOf(nobody)).toContain("Nobody from the family can approve yet");

      await options.approver("not-yet-k", id);
      expect(messageOf(await options.send(id, [bare?.id ?? ""]))).toContain("Write what");
      await options.suite.call(SA, "delete", `${WEDDINGS}/${id}/functions/${haldi}`);
      expect(messageOf(await options.send(id, [off?.id ?? ""]))).toContain("Haldi is off");
      expect((await options.send(id, [NOBODY])).status).toBe(404);
      const said = { scopeText: SCOPE };
      expect((await options.at(PM, "patch", id, `/${bare?.id}`, said)).status).toBe(200);
      await options.vendors.at(options.vc, "patch", vendorId, "", { status: "blacklisted" });
      expect(messageOf(await options.send(id, [bare?.id ?? ""]))).toContain("on a wedding now");
    });
  });

  describe("changing them", () => {
    it("keeps the function once the family has seen it, and the work once they chose it", async () => {
      const id = await options.wedding("Changes");
      const kiara = await options.approver("changes-k", id);
      const mehendi = await options.event(id, "Mehendi");
      const { id: vendorId } = await options.vendors.add("Changes");
      const [option] = await options.offer(id, [vendorId], { scopeText: "One photographer" });
      const path = `/${option?.id}`;
      const change = (body: object) => options.at(options.vc, "patch", id, path, body);

      const moved = await change({
        functionId: mehendi,
        internalNotes: "Ask for the silent flash",
      });
      expect(moved.body.data).toMatchObject({
        function: { id: mehendi },
        internalNotes: "Ask for the silent flash",
      });
      await options.send(id, [option?.id ?? ""]);
      expect((await change({ functionId: null })).status).toBe(409);
      expect(faultsOf(await change({ scopeText: "" }))).toHaveProperty("scopeText");
      expect((await change({ scopeText: SCOPE })).body.data.scopeText).toBe(SCOPE);

      await options.answer(kiara, id, option?.id ?? "", { decision: "selected" });
      expect((await change({ scopeText: "Three photographers" })).status).toBe(409);
      expect((await change({ internalNotes: "Booked by phone" })).status).toBe(200);
      expect((await change({})).status).toBe(400);
    });

    it("takes one off with a reason the family never reads, and lets it be offered again", async () => {
      const id = await options.wedding("Taken off");
      const kiara = await options.approver("off-k", id);
      const option = await options.sent(id, "Taken off");
      const off = (body: object) => options.at(PM, "post", id, `/${option.id}/cancel`, body);
      expect((await off({ reason: "" })).status).toBe(400);
      const res = await off({ reason: "They doubled the price" });
      expect(res.body.data).toMatchObject({
        status: "cancelled",
        cancelReason: "They doubled the price",
      });
      const [seen] = await options.theirs(kiara, id);
      expect(seen).toMatchObject({ standing: "withdrawn", canDecide: false });
      expect(JSON.stringify(seen)).not.toContain("doubled");
      expect((await off({ reason: "Again" })).status).toBe(409);
      expect(await options.offer(id, [option.vendor.id])).toHaveLength(1);
    });

    it("has the vendors a family chose looked at again when the wedding's days move (D-327)", async () => {
      const id = await options.wedding("Moves");
      const kiara = await options.approver("moves-k", id);
      const chosen = await options.sent(id, "Moves chosen");
      await options.sent(id, "Moves open");
      await options.answer(kiara, id, chosen.id, { decision: "selected" });
      const later = { dateTo: `${YEAR}-11-23` };
      const moved = await options.suite.call(SA, "patch", `${WEDDINGS}/${id}`, later);
      expect(moved.status, JSON.stringify(moved.body)).toBe(200);
      const steps = await options.suite.prisma.taskStep.findMany({
        where: { task: { projectId: id }, title: { startsWith: "Vendor:" } },
        select: { title: true },
      });
      expect(steps).toEqual([{ title: `Vendor: ${options.vendors.named("Moves chosen")}` }]);
    });

    it("changes nothing on a closed wedding, and sends nothing on a held one", async () => {
      const id = await options.wedding("Shut");
      await options.approver("shut-k", id);
      const { id: vendorId } = await options.vendors.add("Shut");
      const [option] = await options.offer(id, [vendorId], { scopeText: SCOPE });
      const hold = { reason: "The family asked for time" };
      await options.suite.call(SA, "post", `${WEDDINGS}/${id}/hold`, hold);
      const held = await options.send(id, [option?.id ?? ""]);
      expect(held.status).toBe(409);
      expect(messageOf(held)).toContain("on hold");
      await options.suite.prisma.weddingProject.update({
        where: { id },
        data: {
          status: "closed",
          onHoldReason: null,
          statusBeforeHold: null,
          clientAccessUntil: new Date(`${YEAR}-12-31T00:00:00.000Z`),
        },
      });
      const other = await options.vendors.add("Shut other");
      expect((await options.tryOffer(id, [other.id])).status).toBe(409);
      const note = { internalNotes: "Too late" };
      expect((await options.at(options.vc, "patch", id, `/${option?.id}`, note)).status).toBe(409);
      expect((await options.at(options.vc, "get", id)).status).toBe(200);
    });
  });
});
