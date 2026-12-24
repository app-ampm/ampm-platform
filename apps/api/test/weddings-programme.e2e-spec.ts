import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type {
  ClientFunctionDetail,
  FunctionProgramme,
  FunctionTypeView,
  ProgrammeItem,
} from "@ampm/core";

import { removeTestWeddings } from "./wedding-fixtures.js";
import { startWeddings, WEDDINGS, YEAR, type Login, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-WedProgramme";
const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
const TYPES = "/projects-admin/function-types";

type Method = Parameters<WeddingsSuite["call"]>[1];

/**
 * A function's programme and what its family reads of it (TW-35, CP-22, CP-23, AC-07.3): the order of an
 * evening, the lines the team keeps to itself, and who may share one. Then the kinds of function (TW-93).
 */
describe("A function's programme (e2e)", () => {
  let suite: WeddingsSuite;
  let logistics: Login;
  let functionTypeId: string;

  /** The kinds the suite makes, once no function of its own has one. */
  const dropKinds = async () => {
    await removeTestWeddings(suite.prisma, TAG);
    await suite.prisma.functionType.deleteMany({ where: { name: { startsWith: TAG } } });
  };

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    await dropKinds();
    const where = { typeKey: "sangeet" };
    functionTypeId = (await suite.prisma.functionType.findUniqueOrThrow({ where })).id;
    logistics = await suite.staff("logistics", "hospitality");
  });
  afterAll(async () => {
    await dropKinds();
    await suite.close();
  });

  /** A wedding with one function on it, and the way to its programme. */
  async function evening(name: string, extra: object = {}) {
    const body = await suite.minimal(name, { link: NOTHING });
    const made = await suite.call("local:admin", "post", WEDDINGS, body);
    const projectId = made.body.data.projectId as string;
    const res = await suite.call("local:pm", "post", `${WEDDINGS}/${projectId}/functions`, {
      functionTypeId,
      name: "Sangeet",
      functionDate: `${YEAR}-11-21`,
      startTime: "19:30",
      endTime: "01:00",
      ...extra,
    });
    expect(res.status).toBe(201);
    const functionId = res.body.data.id as string;
    const path = `${WEDDINGS}/${projectId}/functions/${functionId}`;
    const lines = (subject: string, method: Method, tail = "", line?: object) =>
      suite.call(subject, method, `${path}/programme${tail}`, line);
    const add = async (line: object, subject = "local:pm") => {
      const answer = await lines(subject, "post", "", line);
      expect(answer.status).toBe(201);
      return answer.body.data as FunctionProgramme;
    };
    const forFamily = (subject: string, tail = `/${functionId}`) =>
      suite.call(subject, "get", `/projects/weddings/${projectId}/functions${tail}`);
    return { projectId, functionId, path, lines, add, forFamily };
  }
  const titles = (items: readonly { title: string }[]) => items.map(({ title }) => title);
  const line = ({ items }: FunctionProgramme, title: string): ProgrammeItem => {
    const found = items.find((item) => item.title === title);
    if (!found) throw new Error(`no line "${title}"`);
    return found;
  };

  it("runs in the order of the evening, past midnight included", async () => {
    const { add, lines, path } = await evening("Order");
    await add({ startTime: "00:15", endTime: "01:00", title: "Last songs" });
    await add({ startTime: "20:15", title: "Performances" });
    await add({ startTime: "19:30", title: "Arrivals" });
    const full = await add({ startTime: "20:15", title: "Snacks" });
    const inOrder = ["Arrivals", "Performances", "Snacks", "Last songs"];
    expect(titles(full.items)).toEqual(inOrder);
    expect(line(full, "Last songs")).toEqual({
      id: expect.any(String),
      startTime: "00:15",
      endTime: "01:00",
      title: "Last songs",
      description: null,
      clientVisible: true,
    });
    // Moved to before dawn, the small hours are where its day begins.
    await suite.call("local:pm", "patch", path, { startTime: "05:00", endTime: "07:00" });
    const moved = (await lines("local:pm", "get")).body.data as FunctionProgramme;
    expect(titles(moved.items)[0]).toBe("Last songs");
  });

  it("changes and drops a line, and refuses times that cannot be", async () => {
    const { add, lines } = await evening("Edit");
    const { id } = line(
      await add({ startTime: "20:00", endTime: "21:00", title: "Dance" }),
      "Dance",
    );
    const later = { startTime: "20:30", description: "Four groups" };
    const edited = await lines("local:pm", "patch", `/${id}`, later);
    expect(edited.body.data.items[0]).toMatchObject({ ...later, endTime: "21:00", title: "Dance" });
    // Only the start is sent: it is held against the end that is stored.
    const wrong = await lines("local:pm", "patch", `/${id}`, { startTime: "21:00" });
    expect(wrong.body.error.details[0].path).toBe("endTime");
    expect((await lines("local:pm", "delete", `/${id}`)).body.data.items).toEqual([]);
    expect((await lines("local:pm", "delete", `/${id}`)).status).toBe(404);
    const actions = await suite.prisma.auditEvent.findMany({
      where: { entityId: id },
      orderBy: { occurredAt: "asc" },
      select: { action: true },
    });
    expect(actions.map(({ action }) => action)).toEqual(["create", "update", "delete"]);
  });

  it("never takes a line through a function it is not part of", async () => {
    const [mine, theirs] = [await evening("Mine"), await evening("Theirs")];
    const { id } = line(await mine.add({ startTime: "20:00", title: "Dance" }), "Dance");
    expect((await theirs.lines("local:pm", "patch", `/${id}`, { title: "x" })).status).toBe(404);
    expect((await theirs.lines("local:pm", "delete", `/${id}`)).status).toBe(404);
    // Nor a function through a wedding it is not on.
    const crossed = `${WEDDINGS}/${theirs.projectId}/functions/${mine.functionId}/programme`;
    expect((await suite.call("local:pm", "get", crossed)).status).toBe(404);
    expect(
      (await suite.call("local:pm", "post", crossed, { startTime: "20:00", title: "x" })).status,
    ).toBe(404);
  });

  describe("what the family reads (AC-07.3)", () => {
    it("is the lines shared with them, and not a word of the others", async () => {
      const { add, lines, forFamily, projectId } = await evening("Family", {
        logisticsNotes: "Service gate",
        internalNotes: "Surprise for the parents",
      });
      const bride = await suite.family("bride", projectId);
      await add({ startTime: "19:30", title: "Arrivals" });
      const kept = await add({ startTime: "21:30", title: "Secret dance", clientVisible: false });
      const seen = await forFamily(bride.subject);
      expect(seen.status).toBe(200);
      const detail = seen.body.data as ClientFunctionDetail;
      expect(detail.programme).toEqual([
        {
          id: expect.any(String),
          startTime: "19:30",
          endTime: null,
          title: "Arrivals",
          description: null,
        },
      ]);
      const text = JSON.stringify(seen.body);
      for (const word of ["Secret", "Service gate", "Surprise", "otes", "eadiness", "isible"]) {
        expect(text, word).not.toContain(word);
      }

      // Shared, it is theirs on the next read; the sharing is in the record as that.
      const { id } = line(kept, "Secret dance");
      await lines("local:pm", "patch", `/${id}`, { clientVisible: true });
      const after = (await forFamily(bride.subject)).body.data as ClientFunctionDetail;
      expect(titles(after.programme)).toEqual(["Arrivals", "Secret dance"]);
      const where = { entityId: id, action: "share" } as const;
      expect(await suite.prisma.auditEvent.count({ where })).toBe(1);
      await lines("local:pm", "patch", `/${id}`, { clientVisible: false });
      const back = (await forFamily(bride.subject)).body.data as ClientFunctionDetail;
      expect(titles(back.programme)).toEqual(["Arrivals"]);
    });

    it("still says that a function was cancelled, and when (AC-07.4)", async () => {
      const { path, forFamily, projectId } = await evening("Cancelled");
      const groom = await suite.family("groom", projectId);
      await suite.call("local:pm", "post", `${path}/cancel`);
      const { items } = (await forFamily(groom.subject, "")).body.data;
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        name: "Sangeet",
        status: "cancelled",
        cancelledAt: expect.any(String),
      });
    });

    it("is their own wedding's, while they may read it", async () => {
      const [mine, theirs] = [await evening("Own"), await evening("Neighbour")];
      const parent = await suite.family("parent", mine.projectId);
      expect((await mine.forFamily(parent.subject, "")).status).toBe(200);
      expect((await theirs.forFamily(parent.subject, "")).status).toBe(404);
      expect((await theirs.forFamily(parent.subject)).status).toBe(404);
      const crossed = `/projects/weddings/${mine.projectId}/functions/${theirs.functionId}`;
      expect((await suite.call(parent.subject, "get", crossed)).status).toBe(404);
      for (const subject of ["local:pm", "local:prospect", "local:client"]) {
        expect((await mine.forFamily(subject, "")).status, subject).toBe(404);
      }

      const where = { id: mine.projectId };
      const over = { status: "closed", clientAccessUntil: new Date(Date.now() - 1000) } as const;
      await suite.prisma.weddingProject.update({ where, data: over });
      expect((await mine.forFamily(parent.subject, "")).status).toBe(404);
    });
  });

  it("lets Hospitality write lines, and only the Project Manager share them", async () => {
    const { add, lines, projectId } = await evening("Sharing");
    const team = `${WEDDINGS}/${projectId}/team`;
    await suite.call("local:pm", "post", team, { userId: logistics.userId });
    const arrivals = { startTime: "19:00", title: "Buses" };
    const { id, clientVisible } = line(await add(arrivals, logistics.subject), "Buses");
    expect(clientVisible).toBe(false);

    const asHospitality = (method: Method, tail: string, body?: object) =>
      lines(logistics.subject, method, tail, body);
    const shared = { ...arrivals, clientVisible: true };
    expect((await asHospitality("post", "", shared)).status).toBe(403);
    expect((await asHospitality("patch", `/${id}`, { clientVisible: true })).status).toBe(403);
    // Saying again what already stands shares nothing.
    const same = { title: "Coaches", clientVisible: false };
    expect((await asHospitality("patch", `/${id}`, same)).status).toBe(200);
    await lines("local:pm", "patch", `/${id}`, { clientVisible: true });
    expect((await asHospitality("patch", `/${id}`, { clientVisible: false })).status).toBe(403);

    const creative = await suite.staff("creative", "creative", projectId);
    expect((await lines(creative.subject, "get")).status).toBe(200);
    expect((await lines(creative.subject, "post", "", arrivals)).status).toBe(403);
  });

  describe("the kinds of function (TW-93)", () => {
    const typed = (res: { body: { data: FunctionTypeView } }) => res.body.data;

    it("are the Super Admin's to add, rename and retire", async () => {
      const made = await suite.call("local:admin", "post", TYPES, { name: `${TAG} Cocktail` });
      expect(made.status).toBe(201);
      const { id, key } = typed(made);
      expect(typed(made)).toMatchObject({ isActive: true, sortOrder: expect.any(Number) });
      const again = { name: `${TAG} Cocktail` };
      expect((await suite.call("local:admin", "post", TYPES, again)).status).toBe(409);
      for (const subject of ["local:pm", "local:fa"]) {
        expect((await suite.call(subject, "post", TYPES, { name: "x" })).status).not.toBe(201);
      }

      const { projectId, functionId } = await evening("Kinds", { functionTypeId: id });
      const change = { name: `${TAG} Cocktails`, isActive: false };
      const retired = await suite.call("local:admin", "patch", `${TYPES}/${id}`, change);
      expect(typed(retired)).toMatchObject({ ...change, key });

      // It stays on the function that has it, which may still be edited, and no new one may take it.
      const functions = `${WEDDINGS}/${projectId}/functions`;
      const kept = await suite.call("local:pm", "patch", `${functions}/${functionId}`, {
        functionTypeId: id,
        theme: "Gatsby",
      });
      expect(kept.body.data).toMatchObject({ theme: "Gatsby", type: { id, name: change.name } });
      const fresh = { functionTypeId: id, name: "Second", functionDate: `${YEAR}-11-21` };
      expect((await suite.call("local:pm", "post", functions, fresh)).status).toBe(400);
      const options = await suite.call("local:pm", "get", `${functions}/options`);
      const offered = options.body.data.types as { id: string }[];
      expect(offered.map((type) => type.id)).not.toContain(id);
    });

    it("begin with the seven AMPM plans, in the order of a wedding", async () => {
      const { body } = await suite.call("local:admin", "get", TYPES);
      const keys = (body.data.items as FunctionTypeView[]).map(({ key }) => key);
      expect(keys.slice(0, 7)).toEqual([
        "mehendi",
        "haldi",
        "sangeet",
        "ceremony",
        "reception",
        "brunch",
        "other",
      ]);
    });
  });
});
