import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, startFunctions, type FunctionsSuite } from "./functions-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-WedFunctionRights";

/**
 * Who changes a wedding's functions (permission-matrix §5.6, §7), and what cancelling one keeps (AC-07.4).
 */
describe("Who changes a wedding's functions (e2e)", () => {
  let suite: WeddingsSuite;
  let functions: FunctionsSuite;
  let logistics: Login;

  beforeAll(async () => {
    functions = await startFunctions(TAG);
    suite = functions.suite;
    logistics = await suite.staff("logistics", "hospitality");
  });
  afterAll(() => suite.close());

  const sangeet = (extra?: object) => functions.sangeet(extra);
  const wedding = (name: string, extra?: object) => functions.wedding(name, extra);
  const add = (id: string, extra?: object) => functions.add(id, extra);
  const names = (id: string) => functions.names(id);
  const at: FunctionsSuite["at"] = (...request) => functions.at(...request);

  describe("where one stands (AC-07.4)", () => {
    it("is confirmed by the Project Manager, and by nobody else", async () => {
      const id = await wedding("Confirm");
      const made = await add(id);
      const confirm = (subject: string) => at(subject, "post", id, `/${made.id}/confirm`);
      expect((await confirm("local:admin")).status).toBe(403);
      expect((await confirm("local:pm")).body.data.status).toBe("confirmed");
      expect((await confirm("local:pm")).status).toBe(409);
      // A confirmed one is not taken off as a mistake.
      expect((await at("local:pm", "delete", id, `/${made.id}`)).status).toBe(409);
      // Its details may still be corrected.
      const later = await at("local:pm", "patch", id, `/${made.id}`, { startTime: "20:00" });
      expect(later.body.data).toMatchObject({ status: "confirmed", startTime: "20:00" });
    });

    it("keeps the record of one that is cancelled, with its date, and changes nothing more", async () => {
      const id = await wedding("Cancel");
      const made = await add(id, { theme: "Palace night" });
      const line = { startTime: "19:30", title: "Welcome" };
      const programme = `/${made.id}/programme`;
      expect((await at("local:pm", "post", id, programme, line)).status).toBe(201);
      const cancelled = await at("local:admin", "post", id, `/${made.id}/cancel`);
      expect(cancelled.status).toBe(200);
      expect(cancelled.body.data).toMatchObject({ status: "cancelled", theme: "Palace night" });
      const since = Date.now() - Date.parse(cancelled.body.data.cancelledAt as string);
      expect(since).toBeLessThan(60_000);
      expect(await names(id)).toEqual(["Sangeet"]);

      const lines = (await at("local:pm", "get", id, programme)).body.data.items;
      expect(lines).toHaveLength(1);
      const refused = [
        await at("local:pm", "patch", id, `/${made.id}`, { theme: "Other" }),
        await at("local:pm", "post", id, `/${made.id}/confirm`),
        await at("local:pm", "post", id, `/${made.id}/cancel`),
        await at("local:pm", "delete", id, `/${made.id}`),
        await at("local:pm", "post", id, programme, line),
        await at("local:pm", "patch", id, `${programme}/${lines[0].id}`, { title: "x" }),
        await at("local:pm", "delete", id, `${programme}/${lines[0].id}`),
      ];
      expect(refused.map(({ status }) => status)).toEqual(refused.map(() => 409));
      const events = await auditsOf(suite, made.id);
      expect(events.map(({ action }) => action)).toEqual(["create", "update"]);
      expect(events[1]).toMatchObject({
        beforeJson: { status: "planned" },
        afterJson: { status: "cancelled" },
      });
    });
  });

  describe("who changes what (permission-matrix §5.6)", () => {
    it("gives Creative the look and Hospitality the logistics, on their own weddings", async () => {
      const id = await wedding("Rights");
      const made = await add(id, { internalNotes: "Keep the dance quiet" });
      const creative = await suite.staff("creative", "creative");
      const people = [creative.subject, logistics.subject];
      for (const subject of people) {
        expect((await at(subject, "get", id)).status, subject).toBe(404);
      }
      for (const { userId } of [creative, logistics]) {
        await suite.call("local:pm", "post", `${WEDDINGS}/${id}/team`, { userId });
      }
      for (const subject of people) {
        const seen = await at(subject, "get", id, `/${made.id}`);
        expect(seen.body.data, subject).toMatchObject({ internalNotes: "Keep the dance quiet" });
      }

      const edit = (subject: string, path: string, body: object) =>
        at(subject, "patch", id, `/${made.id}${path}`, body);
      const look = { theme: "Palace night", dressCode: "Festive" };
      const logisticsNotes = "Band loads in from 15:00";
      expect((await edit(creative.subject, "/look", look)).body.data).toMatchObject(look);
      expect((await edit(logistics.subject, "/look", look)).status).toBe(403);
      const noted = await edit(logistics.subject, "/logistics", { logisticsNotes });
      expect(noted.body.data).toMatchObject({ logisticsNotes, ...look });
      expect((await edit(creative.subject, "/logistics", { logisticsNotes })).status).toBe(403);
      // Neither route takes anything of the rest.
      expect((await edit(creative.subject, "/look", { name: "Mine" })).status).toBe(400);
      for (const subject of people) {
        expect((await edit(subject, "", { name: "Mine" })).status, subject).toBe(403);
        expect((await at(subject, "post", id, "", sangeet())).status, subject).toBe(403);
        expect((await at(subject, "get", id, "/options")).status, subject).toBe(403);
        for (const move of ["confirm", "cancel"]) {
          const res = await at(subject, "post", id, `/${made.id}/${move}`);
          expect(res.status, `${subject} ${move}`).toBe(403);
        }
        expect((await at(subject, "delete", id, `/${made.id}`)).status, subject).toBe(403);
      }
    });

    it("lets Sales and Finance read every wedding's, and change none of it", async () => {
      const id = await wedding("Readers");
      const made = await add(id, { internalNotes: "Keep the dance quiet" });
      for (const subject of ["local:sm", "local:fa"]) {
        const seen = await at(subject, "get", id, `/${made.id}`);
        expect(seen.body.data, subject).toMatchObject({ internalNotes: "Keep the dance quiet" });
        const refused = [
          await at(subject, "post", id, "", sangeet()),
          await at(subject, "patch", id, `/${made.id}`, { name: "x" }),
          await at(subject, "patch", id, `/${made.id}/look`, { theme: "x" }),
          await at(subject, "post", id, `/${made.id}/cancel`),
          await at(subject, "delete", id, `/${made.id}`),
        ];
        expect(
          refused.map(({ status }) => status),
          subject,
        ).toEqual(refused.map(() => 403));
        // The programme is not theirs to read at all.
        const programme = await at(subject, "get", id, `/${made.id}/programme`);
        expect(programme.status, subject).toBe(404);
      }
    });

    it("hides them from staff not on the wedding, from its family and from another wedding", async () => {
      const id = await wedding("Hidden");
      const other = await wedding("Hidden other");
      const made = await add(id);
      const bride = await suite.family("bride", id);
      for (const subject of ["local:ht", logistics.subject, bride.subject, "local:prospect"]) {
        expect((await at(subject, "get", id)).status, subject).toBe(404);
        expect((await at(subject, "post", id, "", sangeet())).status, subject).toBe(404);
      }
      for (const method of ["get", "delete"] as const) {
        expect((await at("local:pm", method, other, `/${made.id}`)).status).toBe(404);
      }
      const crossed = await at("local:pm", "patch", other, `/${made.id}`, { name: "x" });
      expect(crossed.status).toBe(404);
      expect((await at("local:pm", "post", other, `/${made.id}/cancel`)).status).toBe(404);
    });

    it("stops with the wedding, and with the switch", async () => {
      const id = await wedding("Closed");
      const made = await add(id);
      await suite.prisma.weddingProject.update({ where: { id }, data: { status: "closed" } });
      expect((await at("local:pm", "get", id)).status).toBe(200);
      expect((await at("local:pm", "post", id, "", sangeet())).status).toBe(409);
      expect((await at("local:pm", "patch", id, `/${made.id}`, { name: "x" })).status).toBe(409);
      expect((await at("local:pm", "post", id, `/${made.id}/cancel`)).status).toBe(409);
      await suite.switchTo(false);
      expect((await at("local:pm", "get", id)).status).toBe(404);
      await suite.switchTo(true);
    });
  });
});
