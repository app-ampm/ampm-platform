import type {
  GuestImportCheck,
  GuestImportField,
  GuestImportFile,
  GuestImportPlanInput,
  GuestImportResult,
} from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { workbookOf } from "../src/common/workbook/workbook.js";
import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { auditsOf } from "./functions-suite.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const HEADERS = ["Family", "Name", "Mobile", "Food", "Side", "Sangeet", "Aadhaar", "Allergies"];
/** Made up, with a right check digit. */
const AADHAAR = "2345 6789 0124";

const excel = (rows: readonly (readonly string[])[], headers = HEADERS): Promise<Buffer> =>
  workbookOf([{ name: "Guests", columns: headers.map((header) => ({ header, width: 20 })), rows }]);
const csv = (rows: readonly (readonly string[])[], headers = HEADERS): Buffer =>
  Buffer.from([headers, ...rows].map((cells) => cells.join(",")).join("\r\n"));

/** Guests from a family's own file (TW-58, AC-35.2 to AC-35.4, phase 3 slice 1d, D-360). */
describe("Guests from a family's file (e2e)", () => {
  let guests: GuestsSuite;
  let other: Login;
  let host: Login;
  let manager: Login;
  let projectId: string;
  const tokens = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
  const rsvp = () => guests.rsvp.subject;

  beforeAll(async () => {
    guests = await startGuests("E2E-Import");
    host = await guests.suite.staff("host", "hospitality");
    manager = await guests.suite.staff("manager", "project_manager");
    other = await guests.suite.staff("other", "rsvp_team");
    projectId = await guests.guestWedding("Import", host, manager);
    await guests.add(projectId, { name: "Sangeet" });
  });
  afterAll(() => guests.suite.close());

  const send = async (bytes: Buffer, { subject = rsvp(), wedding = projectId, query = "" } = {}) =>
    request(guests.suite.app.getHttpServer())
      .post(`${WEDDINGS}/${wedding}/guest-imports${query}`)
      .set("authorization", `Bearer ${await tokens.mint(subject)}`)
      .set("content-type", "application/octet-stream")
      .send(bytes);
  const fileOf = async (bytes: Buffer, wedding = projectId): Promise<GuestImportFile> => {
    const res = await send(bytes, { wedding });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data as GuestImportFile;
  };
  const step = (
    what: "check" | "add",
    { id }: Pick<GuestImportFile, "id">,
    plan: object,
    { subject = rsvp(), wedding = projectId } = {},
  ) => guests.on(subject, "post", wedding, `/guest-imports/${id}/${what}`, plan);
  /** What the file itself suggests, as the board has it, with whose guests they are. */
  const suggested = ({ columns }: GuestImportFile, more: Partial<GuestImportPlanInput> = {}) => ({
    columns: columns.flatMap(({ index, suggestion }) =>
      suggestion ? [{ index, ...suggestion }] : [],
    ),
    side: "groom",
    ...more,
  });
  const listed = async (wedding = projectId) =>
    guests.suite.prisma.guest.findMany({
      where: { projectId: wedding, deletedAt: null },
      orderBy: { createdAt: "asc" },
      include: { household: true, attendance: true },
    });

  it("AC-35.2, AC-35.3: 412 guests in 168 households come in with their food and what they are asked to", async () => {
    const wedding = await guests.guestWedding("Large list");
    const { id: party } = await guests.add(wedding, { name: "Sangeet" });
    const foods = ["Veg", "NV", "Jain", ""];
    const rows = Array.from({ length: 412 }, (_, at) => [
      `House ${(at % 168) + 1}`,
      `Guest ${at + 1} Shah`,
      at < 400 ? String(9_810_000_000 + at) : "",
      foods[at % 4]!,
      at % 2 ? "Boy side" : "",
      at % 4 === 3 ? "" : "Yes",
      AADHAAR,
      "",
    ]);
    const file = await fileOf(await excel(rows), wedding);
    expect(file).toMatchObject({ people: 412, sheet: 0, sheets: [{ index: 0, name: "Guests" }] });
    const plan = suggested(file, { side: "bride" });
    const checked = (await step("check", file, plan, { wedding })).body.data as GuestImportCheck;
    const counts = { guests: 412, households: 168, leftOut: 0 };
    expect(checked).toMatchObject({ ...counts, withPhone: 400, problemCount: 0, lookalikes: [] });
    expect(await listed(wedding)).toEqual([]);

    const added = await step("add", file, plan, { wedding });
    expect(added.status).toBe(200);
    expect(added.body.data as GuestImportResult).toEqual(counts);
    const people = await listed(wedding);
    expect(people).toHaveLength(412);
    expect(new Set(people.map(({ familyGroupId }) => familyGroupId)).size).toBe(168);
    expect(
      people.every(({ source, household }) => source === "import" && household.source === "import"),
    ).toBe(true);
    expect(people.filter(({ isGroupPrimary }) => isGroupPrimary)).toHaveLength(168);
    const places = people.flatMap(({ attendance }) => attendance);
    expect(places).toHaveLength(309);
    expect(places.every((one) => one.functionId === party && one.status === "no_response")).toBe(
      true,
    );
    expect(JSON.stringify(people)).not.toContain(AADHAAR);
  });

  it("AC-35.2: whoever looks like a guest on the list waits for the team, and is merged with nobody", async () => {
    await guests.household(projectId, {
      name: "Rao",
      guests: [{ firstName: "Meera", lastName: "Rao", phone: "+91 98111 22333" }],
    });
    const before = (await listed()).length;
    const file = await fileOf(
      csv([
        ["Rao family", "M. Rao", "98111 22333", "", "", "", "", ""],
        ["Desai", "Nikhil Desai", "98111 22334", "", "", "", "", ""],
      ]),
    );
    const plan = suggested(file);
    const checked = (await step("check", file, plan)).body.data as GuestImportCheck;
    expect(checked).toMatchObject({ guests: 1, leftOut: 1 });
    expect(checked.lookalikes).toEqual([
      expect.objectContaining({
        line: 2,
        by: "phone",
        as: { name: "Meera Rao", household: "Rao", line: null },
        isAdded: false,
      }),
    ]);
    const both = { ...plan, addAnyway: [2] };
    expect((await step("add", file, both)).body.data).toEqual({
      guests: 2,
      households: 2,
      leftOut: 0,
    });
    expect(await listed()).toHaveLength(before + 2);
  });

  it("AC-35.4: identity numbers are never kept, and what a guest needs only by the team's own word", async () => {
    const file = await fileOf(csv([["Iyer", "Lata Iyer", "", "Veg", "", "", AADHAAR, "Peanuts"]]));
    const of = (header: string) => file.columns.find((column) => column.header === header);
    expect(of("Aadhaar")).toMatchObject({ kind: "identity", samples: [], suggestion: null });
    expect(of("Allergies")).toMatchObject({ kind: "private", samples: [], suggestion: null });
    const job = await guests.suite.prisma.importJob.findUniqueOrThrow({ where: { id: file.id } });
    expect(JSON.stringify(job.planJson)).toContain("Lata Iyer");
    expect(JSON.stringify(job)).not.toMatch(/2345.?6789/);

    const needs = { index: of("Allergies")!.index, field: "allergiesText" as const };
    const plan = suggested(file);
    const res = await step("add", file, { ...plan, columns: [...plan.columns, needs] });
    expect(res.status).toBe(200);
    const [lata] = (await listed()).filter(({ firstName }) => firstName === "Lata");
    expect(lata).toMatchObject({ allergiesText: "Peanuts", dietaryPreference: "veg" });

    const kept = await guests.suite.prisma.importJob.findUniqueOrThrow({ where: { id: file.id } });
    expect(kept).toMatchObject({ status: "applied", planJson: null, rowCount: 1 });
    const [event] = await auditsOf(guests.suite, file.id);
    const fields: GuestImportField[] = [
      "household",
      "name",
      "phone",
      "dietaryPreference",
      "side",
      "function",
      "allergiesText",
    ];
    expect(event).toMatchObject({
      action: "create",
      afterJson: { guests: 1, fields },
    });
    const history = await auditsOf(guests.suite, lata!.familyGroupId);
    expect(history).toEqual([
      expect.objectContaining({ afterJson: { guestIds: [lata!.id], importJobId: file.id } }),
    ]);
    expect(JSON.stringify([event, history])).not.toMatch(/Lata|Peanuts/);
  });

  it("is added once, by whoever sent it, to the wedding it was sent for, within a day", async () => {
    const elsewhere = await guests.guestWedding("Elsewhere", manager);
    const file = await fileOf(csv([["Bose", "Tara Bose", "", "", "", "", "", ""]]));
    const plan = suggested(file);
    expect((await step("add", file, plan, { subject: manager.subject })).status).toBe(404);
    expect((await step("add", file, plan, { wedding: elsewhere })).status).toBe(404);
    const [one, two] = await Promise.all([step("add", file, plan), step("add", file, plan)]);
    expect([one.status, two.status].toSorted()).toEqual([200, 409]);
    expect((await listed()).filter(({ firstName }) => firstName === "Tara")).toHaveLength(1);

    const old = await fileOf(csv([["Bose", "Uma Bose", "", "", "", "", "", ""]]));
    const createdAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
    await guests.suite.prisma.importJob.update({ where: { id: old.id }, data: { createdAt } });
    expect((await step("check", old, plan)).status).toBe(409);
    const first = await fileOf(csv([["Bose", "Uma Bose", "", "", "", "", "", ""]]));
    await fileOf(csv([["Bose", "Ved Bose", "", "", "", "", "", ""]]));
    expect((await step("add", first, plan)).status).toBe(409);
  });

  it("AC-35.3: is there for the team of the wedding that adds its guests, and for nobody else", async () => {
    const bytes = csv([["Sen", "Asha Sen", "", "", "", "", "", ""]]);
    const status = async (subject: string) => (await send(bytes, { subject })).status;
    expect(await status(other.subject)).toBe(404);
    expect(await status(host.subject)).toBe(404);
    expect(await status("local:admin")).toBe(201);
    // The Project Manager's file comes in as the RSVP team's does.
    const { subject } = manager;
    const wedding = await guests.guestWedding("Same result", manager);
    await guests.add(wedding, { name: "Sangeet" });
    const sent = await send(csv([["Dutt", "Zoya Dutt", "", "", "", "", "", ""]]), {
      subject,
      wedding,
    });
    const file = sent.body.data as GuestImportFile;
    expect((await step("add", file, suggested(file), { subject, wedding })).status).toBe(200);
    expect((await listed(wedding)).map(({ firstName }) => firstName)).toEqual(["Zoya"]);
    await guests.guestList(false);
    expect(await status(rsvp())).toBe(404);
    await guests.guestList(true);
  });

  it("refuses a file it cannot read, and a plan for what the wedding does not have", async () => {
    const refusal = async (bytes: Buffer) => (await send(bytes)).body.error as { message: string };
    expect((await refusal(Buffer.from("%PDF-1.7\n"))).message).toMatch(/cannot read this file/);
    expect((await refusal(csv([]))).message).toMatch(/nobody in this file/);
    const file = await fileOf(csv([["Sen", "Asha Sen", "", "", "", "", "", ""]]));
    const plan = suggested(file);
    const strange = { ...plan, functionIds: [file.id] };
    expect((await step("check", file, strange)).status).toBe(400);
    expect((await step("check", file, { ...plan, tier: "Nobody's" })).status).toBe(400);
    expect((await step("check", file, { ...plan, columns: [] })).status).toBe(400);
    expect((await step("check", file, plan)).status).toBe(200);
  });
});
