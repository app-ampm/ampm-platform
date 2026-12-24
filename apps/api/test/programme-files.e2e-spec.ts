import type { ClientFunction } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SAMPLE_WEDDING, restoreSampleWedding } from "../src/modules/demo/sample-wedding.js";
import { messageOf, NOBODY, startFunctions, type FunctionsSuite } from "./functions-suite.js";
import { weddingFilesOn, type WeddingFilesCalls } from "./wedding-files-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const GUESTS = "Guests arrive";
const SECRET = "The couple's surprise";

/** A programme as a PDF and for a calendar (CP-23, CP-38, D-339, AC-07.3). */
describe("A programme as a file (e2e)", () => {
  let functions: FunctionsSuite;
  let files: WeddingFilesCalls;
  let id: string;
  let sangeet: string;
  let kiara: Login;

  beforeAll(async () => {
    functions = await startFunctions("E2E-ProgrammeFiles");
    files = weddingFilesOn(functions.suite);
    id = await functions.wedding("Kapoor");
    kiara = await functions.suite.family("prf-k", id);
    const times = { startTime: "19:30", endTime: "01:00", dressCode: "Festive, no black" };
    sangeet = (await functions.add(id, times)).id;
    await functions.add(id, { name: "Pheras" });
    await line(SECRET, "22:00", false);
  });
  afterAll(async () => functions.suite.close());

  const line = async (title: string, startTime: string, clientVisible: boolean) => {
    const body = { title, startTime, endTime: null, description: null, clientVisible };
    const res = await functions.at(PM, "post", id, `/${sangeet}/programme`, body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
  };
  const ask = (as: "pdf" | "calendar", functionId: string | null, who = kiara.subject, on = id) =>
    functions.suite.call(who, "post", `/projects/weddings/${on}/programme/link`, {
      as,
      functionId,
    });
  const fileOf = async (as: "pdf" | "calendar", functionId: string | null) => {
    const res = await ask(as, functionId);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return files.open(res.body.data);
  };
  const kept = () =>
    functions.suite.prisma.document.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "asc" },
      select: { ownerType: true, documentType: true, versionNumber: true, visibility: true },
    });

  it("is a PDF once a line of it is shared, made again only when it changes", async () => {
    const early = await ask("pdf", sangeet);
    expect([early.status, messageOf(early)]).toEqual([409, expect.stringMatching(/hasn’t shared/)]);
    await line(GUESTS, "19:00", true);
    const shared = await functions.suite.call(
      kiara.subject,
      "get",
      `/projects/weddings/${id}/functions`,
    );
    const lines = (shared.body.data.items as ClientFunction[]).map((fn) => fn.sharedLines);
    expect(lines.sort()).toEqual([0, 1]);

    const file = await fileOf("pdf", sangeet);
    expect(file.headers["content-type"]).toBe("application/pdf");
    expect((file.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");
    await fileOf("pdf", sangeet);
    const one = { ownerType: "function", documentType: "schedule", visibility: "internal" };
    expect(await kept()).toEqual([{ ...one, versionNumber: 1 }]);
    await line("Dinner", "21:00", true);
    await fileOf("pdf", sangeet);
    expect(await kept()).toEqual([
      { ...one, versionNumber: 1 },
      { ...one, versionNumber: 2 },
    ]);
  });

  it("is an event for a calendar, past midnight, with the lines they read and no other", async () => {
    const file = await fileOf("calendar", sangeet);
    expect(file.headers["content-type"]).toMatch(/^text\/calendar/);
    expect(file.headers["content-disposition"]).toMatch(/^attachment; .*\.ics/);
    const text = (file.body as Buffer).toString("utf8").replaceAll("\r\n ", "");
    expect(text).toContain(`UID:${sangeet}@ampm`);
    expect(text).toContain(`DTSTART:${YEAR}1121T140000Z\r\nDTEND:${YEAR}1121T193000Z`);
    expect(text).toContain(`7 pm: ${GUESTS}`);
    expect(text).toContain("What to wear: Festive\\, no black");
    expect(text).not.toContain("surprise");
  });

  it("has every function that stands when none is named, and none that is off", async () => {
    const all = async () => (await fileOf("calendar", null)).body.toString("utf8") as string;
    expect((await all()).match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(await all()).toContain(`DTSTART;VALUE=DATE:${YEAR}1121`);
    expect((await fileOf("pdf", null)).status).toBe(200);
    const off = (await functions.add(id, { name: "Brunch" })).id;
    await functions.suite.prisma.weddingFunction.update({
      where: { id: off },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    expect((await all()).match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect((await ask("calendar", off)).status).toBe(409);
    const empty = await functions.wedding("Empty");
    const other = await functions.suite.family("prf-e", empty);
    expect((await ask("pdf", null, other.subject, empty)).status).toBe(409);
  });

  it("is only for the wedding's own family, and for a demo of its sample", async () => {
    const elsewhere = await functions.wedding("Elsewhere");
    const stranger = await functions.suite.family("prf-s", elsewhere);
    expect((await ask("calendar", sangeet, stranger.subject)).status).toBe(404);
    expect((await ask("calendar", sangeet, stranger.subject, elsewhere)).status).toBe(404);
    expect((await ask("calendar", null, PM)).status).toBe(404);
    expect((await ask("calendar", NOBODY)).status).toBe(404);
    await restoreSampleWedding(functions.suite.prisma, new Date());
    expect((await ask("calendar", null, "local:demo", SAMPLE_WEDDING.id)).status).toBe(201);
    expect((await ask("pdf", null, "local:demo", SAMPLE_WEDDING.id)).status).toBe(201);
  });
});
