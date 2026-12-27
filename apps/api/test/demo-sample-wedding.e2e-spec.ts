import type {
  ClientDesignDetail,
  ClientDesignList,
  ClientFunctionDetail,
  ClientFunctionList,
  ClientGuests,
  ClientMenuDetail,
  ClientMenuList,
  ClientVendorOptionList,
  ClientWeddingDetail,
  DesignCommentPage,
  DocumentLinkView,
  FamilyFileList,
} from "@ampm/core";
import { compareMenus } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { restoreSampleWedding, SAMPLE_WEDDING } from "../src/modules/demo/sample-wedding.js";
import { SAMPLE_DECIDER, SAMPLE_LEAD } from "../src/modules/projects/sample-team.js";
import { startWeddings, WEDDINGS, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-Sample";
const DEMO = "local:demo";
const MINE = "/projects/weddings";
const SAMPLE = `${MINE}/${SAMPLE_WEDDING.id}`;
const STAFF = ["local:admin", "local:pm", "local:sm", "local:ht", "local:fa"];

/**
 * AC-03.5 and AC-03.6 for a wedding (D-316): a demo prospect reads the one sample, changes nothing, and
 * never reaches a real wedding; and nobody but a prospect meets the sample.
 */
describe("The demo's sample wedding (e2e)", () => {
  let suite: WeddingsSuite;
  let realId: string;

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    await restoreSampleWedding(suite.prisma, new Date());
    const res = await suite.call("local:admin", "post", WEDDINGS, await suite.minimal("Real"));
    expect(res.status).toBe(201);
    realId = res.body.data.projectId as string;
  });
  afterAll(async () => suite.close());

  const read = async <T>(path: string): Promise<T> => {
    const res = await suite.call(DEMO, "get", path);
    expect(res.status, path).toBe(200);
    return res.body.data as T;
  };

  /** Switches the guests on beside the weddings; `switchTo(true)` leaves the weddings alone again. */
  const withGuests = async () => {
    const value = { weddings: true, guests: true };
    const path = "/admin/configurations/feature.flags";
    expect((await suite.call("local:admin", "put", path, { value })).status).toBe(200);
  };

  it("is the only wedding a prospect has, and says that weddings are on", async () => {
    const { items } = await read<{ items: { id: string }[] }>(MINE);
    expect(items).toMatchObject([
      { id: SAMPLE_WEDDING.id, name: "Riya & Arjun", status: "planning", datesTentative: false },
    ]);
    expect(await read<{ features: string[] }>("/me")).toMatchObject({ features: ["weddings"] });
  });

  it("reads in full, with an invented team and no family's contacts", async () => {
    const detail = await read<ClientWeddingDetail>(SAMPLE);
    expect(detail.family).toEqual([]);
    expect(detail.hotels).toEqual([]);
    expect(detail.destination?.name).toBe("Jaipur");
    expect(detail.venues).toHaveLength(4);
    expect(detail.team).toMatchObject([
      { name: "Ritu Kapoor", isLead: true, works: ["planning"] },
      { name: "Ishaan Sethi", isLead: false, works: ["design"] },
      { name: "Dev Rao", works: ["vendors"] },
      { name: "Zoya Khan", works: ["travel"] },
    ]);
  });

  it("has four functions over its three days, each with a programme in order", async () => {
    const { items } = await read<ClientFunctionList>(`${SAMPLE}/functions`);
    expect(items.map(({ name }) => name)).toEqual(["Mehendi", "Haldi", "Sangeet", "Wedding"]);
    expect(new Set(items.map(({ functionDate }) => functionDate)).size).toBe(3);
    for (const { id, startTime, venue } of items) {
      const fn = await read<ClientFunctionDetail>(`${SAMPLE}/functions/${id}`);
      expect(fn.programme.length).toBeGreaterThan(1);
      expect(fn.programme[0]?.startTime).toBe(startTime);
      expect(venue).toMatchObject({ hotelName: null, address: "At the hotel, Jaipur" });
    }
    const evening = items[2];
    const { programme } = await read<ClientFunctionDetail>(`${SAMPLE}/functions/${evening?.id}`);
    expect(programme.map((line) => line.startTime)).toEqual(["19:30", "20:15", "21:15", "22:30"]);
  });

  it("was sent six vendors, for the family to look at and AMPM's list never to have (D-333)", async () => {
    const { items } = await read<ClientVendorOptionList>(`${SAMPLE}/vendors`);
    const standings = items.map(({ standing }) => standing).sort();
    expect(standings).toEqual(["booked", "declined", "open", "open", "open", "open"]);
    expect(items.every(({ canDecide }) => !canDecide)).toBe(true);
    const booked = items.find(({ standing }) => standing === "booked");
    // Somebody else than the reader, who would be told that the answer is theirs.
    expect(booked?.answer?.decidedBy).toEqual(SAMPLE_DECIDER);
    expect(await read(`${SAMPLE}/vendor-proposals`)).toEqual({ items: [] });
    const [first] = items;
    const its = `${SAMPLE}/vendors/${first?.id}`;
    expect(await read(`${its}/work`)).toEqual({ gallery: [], videos: [] });
    expect(await read(`${its}/comments`)).toEqual({ items: [], nextCursor: null });
    const writes = [
      suite.call(DEMO, "post", `${its}/decision`, { decision: "selected" }),
      suite.call(DEMO, "post", `${its}/comments`, { body: "Hello" }),
      suite.call(DEMO, "post", `${SAMPLE}/vendors/none`, { optionIds: [first?.id], comment: "No" }),
    ];
    for (const { status } of await Promise.all(writes)) expect([403, 404]).toContain(status);

    const search = `/vendors-admin/vendors?search=${encodeURIComponent(first?.vendor.name ?? "")}`;
    expect((await suite.call("local:admin", "get", search)).body.data.items).toEqual([]);
    const page = `/vendors-admin/vendors/${first?.vendor.id}`;
    expect((await suite.call("local:admin", "get", page)).status).toBe(404);
  });

  it("was shown three designs, with an invented family's words on them (D-337)", async () => {
    const { items } = await read<ClientDesignList>(`${SAMPLE}/designs`);
    expect(items.map(({ title, standing }) => [title, standing])).toEqual([
      ["The sangeet stage", "waiting"],
      ["The invitation card", "in_progress"],
      ["Colours for the three days", "approved"],
    ]);
    expect(items.every(({ current }) => current.cover !== null)).toBe(true);
    const its = `${SAMPLE}/designs/${items[0]?.id}`;
    const stage = await read<ClientDesignDetail>(its);
    expect(stage.approval).toBeNull();
    expect(stage.versions).toMatchObject([
      { versionNumber: 2, shared: { by: { name: "Ishaan Sethi" } }, canComment: false },
      { versionNumber: 1, answer: { by: SAMPLE_DECIDER }, canComment: false },
    ]);
    expect(stage.versions.map(({ pictures }) => pictures.length)).toEqual([2, 1]);
    const comments = `${its}/versions/${stage.versions[0]?.id}/comments`;
    const said = await read<DesignCommentPage>(comments);
    expect(said.items.map(({ author, pin }) => [author.name, pin?.pictureId])).toEqual(
      said.items.map(() => ["Riya", stage.versions[0]?.pictures[0]?.id]),
    );
    expect(said.items).toHaveLength(2);
    expect((await suite.call(DEMO, "post", comments, { body: "Hello" })).status).toBe(404);

    // Nobody at AMPM meets them, among the approvals or anywhere else.
    const path = `/approvals-admin/approvals?state=waiting&projectId=${SAMPLE_WEDDING.id}`;
    expect((await suite.call("local:admin", "get", path)).body.data.items).toEqual([]);
    const staffs = `${WEDDINGS}/${SAMPLE_WEDDING.id}/designs`;
    expect((await suite.call("local:admin", "get", staffs)).status).toBe(404);
  });

  it("was given three files, which it opens and adds none to (D-344)", async () => {
    const { items } = await read<FamilyFileList>(`${SAMPLE}/files`);
    expect(items.map(({ title, type, addedBy }) => [title, type, addedBy])).toEqual([
      ["The lawn, table by table", "floor_plan", null],
      ["Dinner at the sangeet", "menu", null],
      ["What to pack", "other", null],
    ]);
    const its = `${SAMPLE}/files/${items[0]?.id}/link`;
    const opened = await suite.call(DEMO, "post", its);
    expect(opened.status).toBe(201);
    expect((opened.body.data as DocumentLinkView).url).toContain("/documents/");
    const add = await suite.call(DEMO, "post", `${SAMPLE}/files?type=other&title=Mine`);
    expect(add.status).toBe(404);

    // Nor do they stand among the files AMPM keeps (TW-44).
    const kept = await suite.call("local:admin", "get", "/documents-admin/documents?q=pack");
    expect(kept.status).toBe(200);
    expect(JSON.stringify(kept.body)).not.toContain(items[2]?.id);
    const page = `/documents-admin/documents/${items[2]?.id}`;
    expect((await suite.call("local:admin", "get", page)).status).toBe(404);
  });

  it("has 200 of its 264 guests coming, and no household to open (D-377, permission-matrix §6)", async () => {
    const guests = `${SAMPLE}/guests`;
    expect((await suite.call(DEMO, "get", guests)).status).toBe(404);
    await withGuests();
    const { numbers } = await read<ClientGuests>(guests);
    expect(numbers).toMatchObject({
      people: { invited: 264, coming: 200, notComing: 16, waiting: 48 },
      households: 96,
    });
    expect(numbers?.functions.map(({ name }) => name)).toEqual([
      "Mehendi",
      "Haldi",
      "Sangeet",
      "Wedding",
    ]);
    expect(numbers?.functions.every(({ coming, veg }) => coming > veg && veg > 0)).toBe(true);
    expect((await suite.call(DEMO, "get", `${guests}/households`)).status).toBe(404);

    // Nor does the team meet one of them.
    const met = await suite.call("local:admin", "get", "/guests-admin/guests?search=Sample");
    expect(met.body.data.items).toEqual([]);
    await suite.switchTo(true);
  });

  it("was shown three menus, and what they changed (D-380, permission-matrix §6)", async () => {
    const menus = `${SAMPLE}/menus`;
    expect((await suite.call(DEMO, "get", menus)).status).toBe(404);
    await withGuests();
    const { items } = await read<ClientMenuList>(menus);
    expect(items.map(({ title, standing, function: on }) => [title, standing, on.name])).toEqual([
      ["Wedding dinner", "waiting", "Wedding"],
      ["Chaat at the mehendi", "in_progress", "Mehendi"],
      ["Haldi brunch", "approved", "Haldi"],
    ]);
    const { name } = SAMPLE_LEAD;
    const dinner = await read<ClientMenuDetail>(`${menus}/${items[0]?.id}`);
    expect(dinner).toMatchObject({ approval: null, coming: 200 });
    expect(dinner.versions).toMatchObject([
      { versionNumber: 2, status: "shared", shared: { by: { name } }, answer: null },
      { versionNumber: 1, shared: { by: { name } }, answer: { by: SAMPLE_DECIDER } },
    ]);
    const [now, before] = dinner.versions;
    expect(compareMenus(before?.courses ?? [], now?.courses ?? [])).toMatchObject({
      count: 3,
      gone: [{ name: "Jalebi" }],
    });
    // Nobody at AMPM meets them.
    const staffs = `${WEDDINGS}/${SAMPLE_WEDDING.id}/menus`;
    expect((await suite.call("local:admin", "get", staffs)).status).toBe(404);
    await suite.switchTo(true);
  });

  it("has no invitations to read, as the pages it can open have none (permission-matrix §6)", async () => {
    expect((await suite.call(DEMO, "get", `${SAMPLE}/invitations`)).status).toBe(404);
  });

  it("leaves a real wedding as absent as one that does not exist", async () => {
    for (const path of [realId, `${realId}/functions`, SAMPLE_WEDDING.accountId]) {
      expect((await suite.call(DEMO, "get", `${MINE}/${path}`)).status, path).toBe(404);
    }
  });

  it("changes nothing: every write to it is refused", async () => {
    const staffs = `${WEDDINGS}/${SAMPLE_WEDDING.id}`;
    const name = { name: "Mine now" };
    const writes = [
      suite.call(DEMO, "patch", staffs, name),
      suite.call(DEMO, "post", `${staffs}/functions`, name),
      suite.call(DEMO, "post", `${staffs}/hotels`, name),
      suite.call(DEMO, "post", `${staffs}/hold`, { reason: "Later" }),
      suite.call(DEMO, "post", "/chat/conversations", {
        subject: "Sangeet",
        body: "Move it to eight",
        projectId: SAMPLE_WEDDING.id,
      }),
    ];
    for (const { status } of await Promise.all(writes)) expect([403, 404]).toContain(status);
    expect((await read<ClientWeddingDetail>(SAMPLE)).name).toBe("Riya & Arjun");
  });

  it("is met by nobody else: not the team, and not a client", async () => {
    for (const who of [...STAFF, "local:client"]) {
      expect((await suite.call(who, "get", SAMPLE)).status, who).toBe(404);
      const staffs = await suite.call(who, "get", `${WEDDINGS}/${SAMPLE_WEDDING.id}`);
      expect([403, 404], who).toContain(staffs.status);
    }
    const all = await suite.call("local:admin", "get", `${WEDDINGS}?limit=100&search=Riya`);
    expect(all.status).toBe(200);
    expect(JSON.stringify(all.body)).not.toContain(SAMPLE_WEDDING.id);
    // Nor in the lists each of the team works from (AC-03.6).
    const hidden = [SAMPLE_WEDDING.id, SAMPLE_WEDDING.accountId];
    for (const [who, path] of [
      ["local:pm", `${WEDDINGS}?limit=100`],
      ["local:rg", `${WEDDINGS}?limit=100`],
      ["local:ht", "/consultancy-admin/enquiries?limit=100"],
      ["local:fa", "/crm/payments?limit=100"],
    ] as const) {
      const listed = await suite.call(who, "get", path);
      expect(listed.status, `${who} ${path}`).toBe(200);
      const text = JSON.stringify(listed.body);
      for (const id of hidden) expect(text, `${who} ${path}`).not.toContain(id);
    }
    const accounts = await suite.call("local:admin", "get", "/crm/accounts?limit=100&search=Riya");
    expect(accounts.status).toBe(200);
    expect(JSON.stringify(accounts.body)).not.toContain(SAMPLE_WEDDING.accountId);
  });

  it("goes back to how it was when it is restored, and touches no other wedding", async () => {
    const { prisma } = suite;
    const project = { projectId: SAMPLE_WEDDING.id };
    const [first] = await prisma.weddingFunction.findMany({ where: project });
    await prisma.weddingFunction.update({
      where: { id: first?.id ?? "" },
      data: { name: "Changed", deletedAt: new Date() },
    });
    await prisma.externalVenue.create({ data: { projectId: realId, name: "Kept" } });
    const before = await prisma.weddingProject.findUniqueOrThrow({ where: { id: realId } });

    const { inserted } = await restoreSampleWedding(prisma, new Date());
    const again = await restoreSampleWedding(prisma, new Date());
    expect(again).toEqual({ table: "wedding_projects", deleted: inserted - 1, inserted });

    const { items } = await read<ClientFunctionList>(`${SAMPLE}/functions`);
    expect(items.map(({ name }) => name)).toEqual(["Mehendi", "Haldi", "Sangeet", "Wedding"]);
    expect(await prisma.externalVenue.count({ where: { projectId: realId } })).toBe(1);
    expect(await prisma.weddingProject.findUniqueOrThrow({ where: { id: realId } })).toEqual(
      before,
    );
  });

  it("is not there while weddings are switched off", async () => {
    await suite.switchTo(false);
    expect((await suite.call(DEMO, "get", MINE)).status).toBe(404);
    expect(await read<{ features: string[] }>("/me")).toMatchObject({ features: [] });
    await suite.switchTo(true);
  });
});
