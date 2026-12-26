import { randomUUID } from "node:crypto";

import {
  RSVP_NOTICE_VERSION,
  type FunctionHeadcount,
  type GuestHeadcount,
  type Household,
  type RsvpHousehold,
  type RsvpReplyRequestInput,
} from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { workbookOf } from "../src/common/workbook/workbook.js";
import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { startMessages, type MessagesSuite } from "./guest-messages-suite.js";
import { WEDDINGS, YEAR, type Login } from "./weddings-suite.js";

/** The nights they sleep there, their way in and their way home. */
export const NIGHTS = { checkIn: `${YEAR}-11-19`, checkOut: `${YEAR}-11-22` };
export const FLIGHT = {
  ...{ mode: "flight", number: "6E 2131", needsPickup: true },
  ...{ date: NIGHTS.checkIn, time: "13:05" },
} as const;
export const HOME = {
  ...{ ...FLIGHT, number: "6E 2132" },
  ...{ date: NIGHTS.checkOut, time: "18:40" },
} as const;

const HEADERS = ["Family", "Name", "Mobile", "Email", "Food", "Age", "Sangeet", "Haldi"];
const BOTH = ["Yes", "Yes"];
const SANGEET = ["Yes", ""];
/** The bride's family's file: a home reached by email, one by its number alone, and one that stays quiet. */
const FAMILY_FILE = [
  ["Kapoor family", "Meera Kapoor", "9820055501", "meera@example.com", "Jain", "", ...BOTH],
  ["Kapoor family", "Rohan Kapoor", "", "", "NV", "", ...BOTH],
  ["Kapoor family", "Tara Kapoor", "", "", "Veg", "6", ...SANGEET],
  ["Rao family", "Raj Rao", "9820055502", "", "Veg", "", ...SANGEET],
  ["Rao family", "Nisha Rao", "", "", "Veg", "", ...SANGEET],
  ["Sen family", "Bina Sen", "9820055503", "bina@example.com", "Veg", "", ...BOTH],
];

/** One wedding on its way from a family's file to the cars, with what each of those who work on it asks and reads. */
export interface JourneySuite {
  readonly guests: MessagesSuite;
  readonly id: string;
  readonly sangeet: string;
  readonly haldi: string;
  /** The hospitality team, and one of the family. */
  readonly host: Login;
  readonly kavya: Login;
  /** What a request that must succeed answers with. */
  ok<T>(sent: ReturnType<MessagesSuite["on" | "guest"]>): Promise<T>;
  /** What the team reads of the wedding, as its RSVP team unless told otherwise. */
  reads<T>(path: string, subject?: string): Promise<T>;
  does<T>(subject: string, path: string, body: object, method?: "post" | "put"): Promise<T>;
  familyReads<T>(path: string): Promise<T>;
  /** Puts the family's file on the list; answers its households by their names. */
  bringIn(): Promise<ReadonlyMap<string, Household>>;
  /** How many come to a function. */
  comes(functionId: string): Promise<FunctionHeadcount | undefined>;
  /** What a household reads on its own page. */
  pageOf(session: string): Promise<RsvpHousehold>;
}

/** What a household's page sends: everybody comes to all they are asked to, but those who are away. */
export const replyOf = (
  { guests }: RsvpHousehold,
  away: readonly string[] = [],
): RsvpReplyRequestInput => ({
  sendId: randomUUID(),
  noticeVersion: RSVP_NOTICE_VERSION,
  guests: guests.map(({ id, firstName, answers, dietaryPreference }) => ({
    id,
    answers: answers.map(({ functionId }) => ({ functionId, isComing: !away.includes(firstName) })),
    dietaryPreference,
    ...(firstName === "Rohan" ? { allergiesText: "Peanuts" } : {}),
  })),
});

/** Sends the file as the RSVP team, with the columns as the import itself suggests them. */
async function bringFile({ guests, does }: Pick<JourneySuite, "guests" | "does">, id: string) {
  const columns = HEADERS.map((header) => ({ header, width: 20 }));
  const file = await workbookOf([{ name: "Guests", columns, rows: FAMILY_FILE }]);
  const tokens = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
  const team = guests.rsvp.subject;
  const sent = await request(guests.suite.app.getHttpServer())
    .post(`${WEDDINGS}/${id}/guest-imports`)
    .set("authorization", `Bearer ${await tokens.mint(team)}`)
    .set("content-type", "application/octet-stream")
    .send(file);
  expect(sent.status, JSON.stringify(sent.body)).toBe(201);
  const { id: importId, columns: found } = sent.body.data;
  const known = found.flatMap(({ index, suggestion }: { index: number; suggestion?: object }) =>
    suggestion ? [{ index, ...suggestion }] : [],
  );
  const plan = { side: "bride", columns: known };
  await does(team, `/guest-imports/${importId}/check`, plan);
  await does(team, `/guest-imports/${importId}/add`, plan);
}

/**
 * Starts the suite of messages (`startMessages`) with the wedding of the guests' journey.
 *
 * @example
 * let on: JourneySuite;
 * beforeAll(async () => (on = await startJourney("E2E-Journey")));
 */
export async function startJourney(tag: string): Promise<JourneySuite> {
  const guests = await startMessages(tag);
  const { suite } = guests;
  const host = await suite.staff("host", "hospitality");
  const id = await guests.rsvpWedding("Journey", host);
  const kavya = await suite.family("kavya", id);
  await suite.prisma.weddingGuestSettings.update({
    where: { projectId: id },
    data: { asksTravel: true, asksRooms: true },
  });
  const ok: JourneySuite["ok"] = async (sent) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const reads: JourneySuite["reads"] = (path, subject = guests.rsvp.subject) =>
    ok(guests.on(subject, "get", id, path));
  const does: JourneySuite["does"] = (subject, path, body, method = "post") =>
    ok(guests.on(subject, method, id, path, body));
  return {
    ...{ guests, id, host, kavya, ok, reads, does },
    sangeet: (await guests.add(id, { name: "Sangeet" })).id,
    haldi: (await guests.add(id, { name: "Haldi" })).id,
    familyReads: (path) => ok(suite.call(kavya.subject, "get", `/projects/weddings/${id}${path}`)),
    bringIn: async () => {
      await bringFile({ guests, does }, id);
      const where = { projectId: id };
      const rows = await suite.prisma.familyGroup.findMany({ where, select: { id: true } });
      const homes = rows.map((row) => reads<Household>(`/households/${row.id}`));
      return new Map((await Promise.all(homes)).map((home) => [home.name, home]));
    },
    comes: async (functionId) =>
      (await reads<GuestHeadcount>("/guests/headcount")).functions.find(
        (fn) => fn.id === functionId,
      ),
    pageOf: (session) => ok(guests.guest("get", "household", undefined, session)),
  };
}
