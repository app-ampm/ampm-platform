import { randomUUID } from "node:crypto";

import {
  addDays,
  indiaDay,
  type PhoneChangeAnswer,
  type FunctionChecks,
  type FunctionRunOfShow,
  type RoomOnBoard,
  type VendorDelivery,
  type WeddingBillList,
} from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { storedDay } from "../src/db/stored-times.js";
import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { inr } from "./budget-suite.js";
import { FA, SA, startClosing, type ClosingSuite } from "./closing-suite.js";
import { LAKE } from "./functions-suite.js";
import { ago, LONG_THERE } from "./phone-changes-suite.js";
import { EMPTY_ROOM } from "./rooming-suite.js";
import { PAPER } from "./vendors-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

export const TODAY = indiaDay(new Date());
export const YESTERDAY = addDays(TODAY, -1);
export const PM = "local:pm";
const COST = inr(8_000_000);
/** The rooms' nights: they came the day before the first function and leave tomorrow. */
export const STAY = { checkIn: addDays(TODAY, -2), checkOut: addDays(TODAY, 1) } as const;

type Method = Parameters<ClosingSuite["day"]["on"]>[1];

/** One wedding whose days are yesterday and today, with everybody who works on it and somebody of its family. */
export interface WholeWedding {
  readonly closing: ClosingSuite;
  readonly id: string;
  /** Its mehendi, yesterday, and its sangeet, tonight. */
  readonly mehendi: string;
  readonly sangeet: string;
  readonly host: Login;
  readonly vendors: Login;
  readonly family: Login;
  /** What somebody of the team is answered, once it went well. */
  does<T = unknown>(who: string, method: Method, path: string, body?: object): Promise<T>;
  /** The status and the words of a request that is refused. */
  refused(who: string, method: Method, path: string, body?: object): Promise<[number, string]>;
  /** What the family reads. */
  familyReads<T>(path: string): Promise<T>;
  familyStatus(path: string): Promise<number>;
  checksOf(functionId: string): Promise<FunctionChecks>;
  /** Marks the function's checks done, but those already settled. */
  finishChecksOf(functionId: string): Promise<void>;
  eveningOf(functionId: string, who?: string): Promise<FunctionRunOfShow>;
  /** Moves a cue by its title. */
  cue(who: string, title: string, body: object): Promise<void>;
  /** What a phone without a signal kept, and what became of each. */
  phoneSends(who: string, ...changes: readonly object[]): Promise<PhoneChangeAnswer[]>;
  /** The Kapoors come to both functions, and sleep in a confirmed room; nobody else is asked. */
  bringKapoors(): Promise<{
    readonly homeId: string;
    readonly guestIds: string[];
    readonly roomId: string;
  }>;
  /** The band's contract is signed, and its bill written down; answers the bill's id. */
  signsBand(optionId: string): Promise<string>;
  /** What the band brought has come, and is accepted. */
  bandPlayed(optionId: string): Promise<void>;
  /** Makes what was written down a day old, so that things can have happened to it since. */
  aDayAgo(): Promise<void>;
}

/**
 * Starts the closing suite (`startClosing`) with a wedding that is getting ready and whose days are here.
 *
 * @example
 * let on: WholeWedding;
 * beforeAll(async () => (on = await startWholeWedding("E2E-Whole")));
 */
export async function startWholeWedding(tag: string): Promise<WholeWedding> {
  const closing = await startClosing(tag);
  const { day, hanna: host } = closing;
  const { suite } = day;
  const { prisma } = suite;
  const vendors = await suite.staff("vc", "vendor_coordinator");
  const id = await day.guestWedding(`${tag} Kapoor`, host, vendors);
  const family = await suite.family("kavya", id);
  await prisma.weddingProject.update({
    where: { id },
    data: {
      status: "pre_production",
      dateFrom: storedDay(YESTERDAY),
      dateTo: storedDay(TODAY),
    },
  });
  const does: WholeWedding["does"] = async (who, method, path, body) => {
    const res = await day.on(who, method, id, path, body);
    expect(res.status, `${method} ${path}: ${JSON.stringify(res.body)}`).toBeLessThan(300);
    return res.body.data;
  };
  const attach = async (path: string) => {
    const tokens = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    const res = await request(suite.app.getHttpServer())
      .post(`${WEDDINGS}/${id}${path}`)
      .set("authorization", `Bearer ${await tokens.mint(SA)}`)
      .set("content-type", "application/octet-stream")
      .send(PAPER);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  };
  const own = (path: string) => `/projects/weddings/${id}${path}`;
  const add = async (name: string, functionDate: string) => {
    const made = await day.add(id, { name, functionDate, startTime: "19:30", endTime: "23:30" });
    await does(PM, "post", `/functions/${made.id}/confirm`);
    return made.id;
  };
  const mehendi = await add("Mehendi", YESTERDAY);
  const sangeet = await add("Sangeet", TODAY);
  const checksOf: WholeWedding["checksOf"] = async (functionId) => {
    const { functions } = await does<{ functions: FunctionChecks[] }>(PM, "get", "/readiness");
    const found = functions.find((one) => one.function.id === functionId);
    if (!found) throw new Error("the function has no checks");
    return found;
  };
  const eveningOf: WholeWedding["eveningOf"] = async (functionId, who = PM) => {
    const page = await does<{ functions: FunctionRunOfShow[] }>(who, "get", "/run-of-show");
    const found = page.functions.find((one) => one.function.id === functionId);
    if (!found) throw new Error("the function has no run of show");
    return found;
  };

  return {
    ...{ closing, id, mehendi, sangeet, host, vendors, family, does, checksOf, eveningOf },
    refused: async (who, method, path, body) => {
      const res = await day.on(who, method, id, path, body);
      return [res.status, res.body.error?.message ?? JSON.stringify(res.body)];
    },
    familyReads: async (path) => {
      const res = await suite.call(family.subject, "get", own(path));
      expect(res.status, `${path}: ${JSON.stringify(res.body)}`).toBe(200);
      return res.body.data;
    },
    familyStatus: async (path) => (await suite.call(family.subject, "get", own(path))).status,
    finishChecksOf: async (functionId) => {
      for (const check of (await checksOf(functionId)).checks ?? []) {
        if (check.status === "done" || check.exception?.status === "allowed") continue;
        const { version } = check;
        await does(PM, "put", `/readiness/checks/${check.id}/status`, { status: "done", version });
      }
    },
    cue: async (who, title, body) => {
      const cue = (await eveningOf(sangeet)).cues?.find((one) => one.title === title);
      if (!cue) throw new Error(`there is no cue ${title}`);
      const { version } = cue;
      await does(who, "put", `/run-of-show/cues/${cue.id}/status`, { version, ...body });
    },
    phoneSends: async (who, ...changes) => {
      const sent = changes.map((change) => ({ id: randomUUID(), projectId: id, ...change }));
      const madeBy = await suite.userId(who);
      const body = { sentAt: ago(0), madeBy, changes: sent };
      const res = await suite.call(who, "post", "/day-phone/changes", body);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return res.body.data.answers;
    },
    bringKapoors: async () => {
      const people = ["Rohan", "Meera", "Savitri"].map((firstName) => ({ firstName }));
      const home = await day.household(id, { name: "Kapoor family", guests: people });
      const guestIds = home.guests.map((guest) => guest.id);
      for (const guestId of guestIds) {
        for (const functionId of [mehendi, sangeet]) {
          await day.answer(id, guestId, functionId, "attending");
        }
      }
      const kind = await prisma.hotelRoomCategory.findFirstOrThrow({
        where: { hotel: { slug: LAKE }, maxOccupancy: 3, deletedAt: null },
        select: { id: true },
      });
      const block = { categoryId: kind.id, ...STAY, rooms: 1, status: "held" };
      await does(PM, "post", "/room-blocks", {
        ...{ ...block, releaseBy: null, familyRate: null, notes: null },
      });
      const room = { ...EMPTY_ROOM, ...STAY, categoryId: kind.id, numbers: ["211"] };
      const { rooms } = await does<{ rooms: RoomOnBoard[] }>(host.subject, "post", "/rooms", room);
      const roomId = rooms[0]?.id ?? "";
      await does(host.subject, "put", `/rooms/${roomId}/people`, { guestIds });
      const confirmed = { roomIds: [roomId], status: "confirmed" };
      await does(host.subject, "post", "/rooms/status", confirmed);
      return { homeId: home.id, guestIds, roomId };
    },
    signsBand: async (optionId) => {
      const supplier = { party: "vendor", optionId };
      const contract = { title: "Sound and light", supplier, cost: COST };
      const path = "/contracts/suppliers";
      const { id: contractId } = await does<{ id: string }>(SA, "post", path, contract);
      await attach(`${path}/${contractId}/file`);
      const signed = { to: "signed", signedAt: YESTERDAY };
      await does(SA, "post", `${path}/${contractId}/moves`, signed);
      const category = await prisma.budgetCategory.findFirstOrThrow({ select: { id: true } });
      const plan = { categoryId: category.id, title: "Music", estimate: COST, side: "vendor" };
      const line = await does<{ id: string }>(PM, "post", "/budget/lines", plan);
      const dates = { issueDate: YESTERDAY, dueDate: TODAY };
      const bill = { supplier, number: "BT-7", ...dates, cost: COST, lineId: line.id };
      const { items } = await does<WeddingBillList>(FA, "post", "/bills", bill);
      return items[0]?.id ?? "";
    },
    bandPlayed: async (optionId) => {
      const path = `/vendors/${optionId}/deliverables`;
      const list = await does<VendorDelivery>(vendors.subject, "post", path, { title: "The set" });
      for (const to of ["delivered", "accepted"]) {
        await does(PM, "post", `${path}/${list.items[0]?.id}/moves`, { to });
      }
    },
    aDayAgo: async () => {
      const where = { projectId: id };
      await prisma.runOfShowItem.updateMany({ where, data: LONG_THERE });
      await prisma.staffAssignment.updateMany({ where, data: LONG_THERE });
    },
  };
}
