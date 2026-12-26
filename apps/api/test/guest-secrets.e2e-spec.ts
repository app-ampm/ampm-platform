import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { RsvpHousehold } from "@ampm/core";

import { readWorkbook } from "../src/common/workbook/testing/read-workbook.js";
import { addressOf, familyRoutes, namedIn, OF_GUESTS } from "./family-routes.js";
import { startGuestData, type GuestDataSuite, type KnownHome } from "./guest-data-suite.js";
import { replyOf } from "./guest-journey-suite.js";
import { PM, SA } from "./identity-suite.js";
import { DINNER, newestOf } from "./menus-suite.js";
import { plantCells, type PlantedCells } from "./planted-cells.js";
import { secretOf } from "./rsvp-suite.js";
import type { Login } from "./weddings-suite.js";

const TAG = "E2E-Secrets";
const ASKS = {
  ...{ rsvpPhone: "+919820011122", rsvpHours: "10:00 to 19:00" },
  ...{ asksTravel: true, asksRooms: true },
};

/** What only AMPM reads. Each is planted, or finding none of them would prove nothing. */
const NEVER = [
  ...["guests.phone", "guests.email", "guests.allergies_text", "guests.accessibility_needs"],
  ...["guests.internal_notes", "guests.special_requests", "family_groups.internal_notes"],
  ...["guest_calls.note", "guest_support_requests.message", "guest_support_requests.claimed_phone"],
  ...["identity_documents.masked_reference", "identity_documents.issuing_country"],
  ...["room_blocks.internal_rate_amount", "room_blocks.client_rate_amount"],
  ...["room_blocks.internal_notes", "room_allocations.notes", "household_stays.wishes"],
  ...["travel_segments.notes", "vehicles.driver_phone", "vehicles.registration_number"],
  ...["menus.plate_price", "wedding_projects.internal_notes"],
];

/** What the family reads of its wedding's days, its guests, their rooms and journeys, and its menus (D-377, D-385, D-391). */
const FAMILY_READS = [
  ...["family_groups.name", "guests.first_name", "guests.last_name"],
  ...["functions.dress_code", "functions.name", "functions.theme"],
  ...["menu_items.course", "menu_items.description", "menu_items.name"],
  ...["menu_versions.summary", "menus.title"],
  "travel_segments.from_place",
  ...["wedding_projects.code", "wedding_projects.name"],
];

/** What a guest reads on the page of their own household, with whom to ring (D-365, D-387). */
const GUEST_READS = [
  ...["family_groups.name", "guests.first_name", "guests.last_name"],
  "functions.name",
  "travel_segments.number",
  ...["wedding_guest_settings.rsvp_hours", "wedding_guest_settings.rsvp_phone"],
  "wedding_projects.name",
];

describe("What leaves AMPM of a wedding's guests, each cell of it known by its value (e2e)", () => {
  let data: GuestDataSuite;
  let home: KnownHome;
  let menuId: string;
  let secret: string;
  let reader: Login;
  let planted: PlantedCells;

  const does = async (subject: string, path: string, body: object = {}) => {
    const res = await data.identity.rooming.on(subject, "post", home.wedding.id, path, body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const columnsIn = (answers: readonly unknown[]) => [
    ...new Set(planted.seenIn(answers).map(({ column }) => column)),
  ];

  /** A menu the family was shown, by somebody who may approve it. */
  async function shownMenu(): Promise<string> {
    const { suite } = data.identity.rooming;
    reader = await suite.family("reader", home.wedding.id);
    await suite.prisma.projectMember.updateMany({
      where: { userId: reader.userId },
      data: { canApprove: true },
    });
    const menu = { title: "Dinner", functionId: home.functionId, serviceStyle: "buffet" };
    const { id } = await does(SA, "/menus", menu);
    const { id: versionId } = newestOf(await does(SA, `/menus/${id}/versions`, DINNER));
    await does(PM, `/menus/${id}/versions/${versionId}/share`);
    return id;
  }

  beforeAll(async () => {
    data = await startGuestData(TAG);
    home = await data.known("Basu");
    const { rooming } = data.identity;
    const { id: projectId } = home.wedding;
    await rooming.coming({ id: projectId, sangeet: home.functionId }, "Dutta", ["Bina"]);
    menuId = await shownMenu();
    await does(rooming.hospitality.subject, "/rooms/status", {
      roomIds: [home.roomId],
      status: "confirmed",
    });
    await rooming.showFamily(projectId);
    const { prisma } = rooming.suite;
    await prisma.weddingGuestSettings.update({ where: { projectId }, data: ASKS });
    const { id: linkId } = await prisma.rsvpToken.findFirstOrThrow({
      where: { familyGroupId: home.homeId },
    });
    secret = secretOf(await does(rooming.rsvp.subject, `/guest-links/${linkId}/replace`));
    planted = await plantCells(prisma, projectId);
  });
  afterAll(async () => {
    // A suite finds its weddings by their names when it takes them away.
    const { prisma } = data.identity.rooming.suite;
    await prisma.weddingProject.update({ where: { id: home.wedding.id }, data: { name: TAG } });
    await data.close();
  });

  it("knows every private cell by its value", () => {
    const columns = new Set(planted.cells.map(({ column }) => column));
    expect(NEVER.filter((column) => !columns.has(column))).toEqual([]);
  });

  it("the family reads its guests' names, days, rooms and cities, and nothing else of them", async () => {
    const { suite } = data.identity.rooming;
    const { functionId, homeId: householdId } = home;
    const records = { projectId: home.wedding.id, householdId, menuId, functionId };
    // With every switch on, so that no address of theirs is closed for want of one.
    await suite.call("local:admin", "put", "/admin/configurations/feature.flags", {
      value: { weddings: true, guests: true, wedding_day: true },
    });
    const asked = familyRoutes.filter(
      (route) => route.method === "get" && namedIn(route).every((part) => part in records),
    );
    const answers: unknown[] = [];
    for (const route of asked) {
      const res = await suite.call(reader.subject, "get", addressOf(route, records));
      expect(res.status, route.path).toBe(200);
      answers.push(res.body);
    }
    expect(columnsIn(answers).sort()).toEqual([...FAMILY_READS].sort());
    // None of the guests' own addresses was passed by.
    const left = familyRoutes.filter(
      (route) => OF_GUESTS.test(route.path) && route.method === "get" && !asked.includes(route),
    );
    expect(left).toEqual([]);
  });

  it("a guest reads their own household, and not a word of another", async () => {
    const { suite } = data.identity.rooming;
    const answers: unknown[] = [];
    let session = "";
    const guest = async (method: "get" | "post", path: string, body?: object) => {
      const call = request(suite.app.getHttpServer())
        [method](`/rsvp/${path}`)
        .set("authorization", `Bearer ${session}`);
      const res = await (body ? call.send(body) : call);
      expect(res.status, `${path} ${JSON.stringify(res.body)}`).toBeLessThan(300);
      answers.push(res.body);
      return res.body.data;
    };
    await guest("post", "open", { token: secret });
    ({ sessionToken: session } = await guest("post", "start", { token: secret }));
    await guest("post", "confirm", {});
    const page: RsvpHousehold = await guest("get", "household");
    const reply = replyOf(page);
    const guests = reply.guests.map((one) => ({ ...one, dietaryPreference: "veg" as const }));
    await guest("post", "reply", { ...reply, guests });
    await guest("post", "ask", { message: "Is there a lift?", answerBy: "call" });
    expect((await guest("get", "household")).sentAt).not.toBeNull();

    expect(columnsIn(answers).sort()).toEqual([...GUEST_READS].sort());
    const people = planted
      .seenIn(answers)
      .filter(({ column }) => /^(guests|family_g)/.test(column));
    const theirs = new Set([home.homeId, home.rohan, home.asha]);
    expect(people.filter(({ rowId }) => !theirs.has(rowId))).toEqual([]);
  });

  it("the hotel's list has the names, the kind of room and the days", async () => {
    const { hospitality } = data.identity.rooming;
    const res = await data.identity.rooming.on(
      hospitality.subject,
      "get",
      home.wedding.id,
      "/rooming-lists",
    );
    const hotelId = res.body.data.hotels[0].hotel.id;
    const { workbook } = await does(hospitality.subject, "/rooming-lists", { hotelId });
    const sheets = await readWorkbook(Buffer.from(workbook, "base64"));
    expect(sheets[0]?.rows).toHaveLength(1);
    expect(columnsIn(sheets).sort()).toEqual(["guests.first_name", "guests.last_name"]);
  });
});
