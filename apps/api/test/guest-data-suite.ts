import { randomUUID } from "node:crypto";

import type { FoundGuests, Household } from "@ampm/core";
import { expect } from "vitest";

import { Prisma } from "../src/generated/prisma/client.js";
import {
  PM,
  SA,
  TODAY,
  startIdentity,
  type IdentityScene,
  type IdentitySuite,
} from "./identity-suite.js";
import type { RoomingSuite } from "./rooming-suite.js";

type Response = ReturnType<RoomingSuite["on"]>;

const DATA = "/guests-admin/data";
/** By these the messages of this suite are told from others. */
const TEMPLATE = "e2e.guest_data";
const EVENT = "e2e.guest_data";

/** Two people of one home about whom AMPM holds something of every kind, each of it with this word in it. */
export interface KnownHome {
  readonly wedding: IdentityScene;
  readonly homeId: string;
  /** Its main contact, and the other one. */
  readonly rohan: string;
  readonly asha: string;
  readonly functionId: string;
  readonly roomId: string;
  readonly journeyId: string;
}

export interface GuestDataSuite {
  readonly identity: IdentitySuite;
  found(search: string, subject?: string): Promise<FoundGuests["items"]>;
  search(search: string, subject?: string): Response;
  held(guestId: string, projectId: string, subject?: string): Response;
  erase(guestId: string, projectId: string, subject?: string, body?: object): Response;
  /** A home of two, known by this word. */
  known(word: string): Promise<KnownHome>;
  /** Every table of the database with a row that has this in it, whatever the column. */
  tablesWith(words: string): Promise<string[]>;
  close(): Promise<void>;
}

/**
 * Starts the suite of identity documents (`startIdentity`) with homes about which AMPM holds something of every kind.
 *
 * @example
 * let data: GuestDataSuite;
 * beforeAll(async () => (data = await startGuestData("E2E-GuestData")));
 */
export async function startGuestData(tag: string): Promise<GuestDataSuite> {
  const identity = await startIdentity(tag);
  const { suite } = identity.rooming;
  const at = (projectId: string, guestId: string) =>
    `${DATA}/weddings/${projectId}/guests/${guestId}`;
  const search: GuestDataSuite["search"] = (words, subject = SA) =>
    suite.call(subject, "get", `${DATA}/guests?search=${encodeURIComponent(words)}`);

  return {
    identity,
    search,
    close: async () => {
      // What a message leaves behind it hangs on no wedding, so no other suite's end takes it away.
      await suite.prisma.notification.deleteMany({ where: { templateKey: TEMPLATE } });
      await suite.prisma.webhookEvent.deleteMany({ where: { eventType: EVENT } });
      await identity.close();
    },
    found: async (words, subject) => {
      const res = await search(words, subject);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return (res.body.data as FoundGuests).items;
    },
    held: (guestId, projectId, subject = SA) =>
      suite.call(subject, "post", `${at(projectId, guestId)}/held`, {}),
    erase: (guestId, projectId, subject = SA, body = { askedBy: "guest" }) =>
      suite.call(subject, "post", `${at(projectId, guestId)}/erase`, body),
    known: (word) => knownHome(identity, word),
    tablesWith: async (words) => {
      const tables = await suite.prisma.$queryRaw<{ name: string }[]>`
        SELECT table_name AS name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1`;
      const hits: string[] = [];
      for (const { name } of tables) {
        const [row] = await suite.prisma.$queryRaw<{ found: boolean }[]>`
          SELECT EXISTS (SELECT 1 FROM ${Prisma.raw(`"${name}"`)} t WHERE t::text ILIKE ${`%${words}%`}) AS found`;
        if (row?.found) hits.push(name);
      }
      return hits;
    },
  };
}

const mail = (word: string) => `${word.toLowerCase()}@example.com`;

/** The people, what they need and what the team notes, by the pages of the team. */
async function onTheList(identity: IdentitySuite, wedding: IdentityScene, word: string) {
  const { on, rsvp, household } = identity.rooming;
  const home: Household = await household(wedding.id, {
    name: `The ${word}s`,
    guests: [
      { firstName: "Rohan", lastName: word, phone: "+919820055501", email: mail(word), city: word },
      { firstName: "Asha", lastName: word, phone: "+919820055502", specialRequests: word },
    ],
  });
  const [rohan = "", asha = ""] = home.guests.map(({ id }) => id);
  const was = { allergiesText: null, accessibilityNeeds: null };
  for (const id of [rohan, asha]) {
    const needs = { allergiesText: `Nuts, ${word}`, accessibilityNeeds: word, was };
    expect((await on(rsvp.subject, "put", wedding.id, `/guests/${id}/needs`, needs)).status).toBe(
      200,
    );
  }
  return { homeId: home.id, rohan, asha };
}

/** What came of them since: calls, a wish, a journey, a car, a message and what they wrote, as it is stored. */
async function sinceThen(
  { rooming }: IdentitySuite,
  projectId: string,
  { homeId: familyGroupId, rohan, asha }: Pick<KnownHome, "homeId" | "rohan" | "asha">,
  word: string,
): Promise<string> {
  const { prisma, userId } = rooming.suite;
  const calledBy = await userId(PM);
  const now = new Date();
  const internalNotes = `Speak slowly to ${word}`;
  await prisma.guest.updateMany({ where: { familyGroupId }, data: { internalNotes } });
  await prisma.familyGroup.update({ where: { id: familyGroupId }, data: { internalNotes } });
  await prisma.guestCall.create({
    data: { projectId, familyGroupId, outcome: "answered", note: word, calledAt: now, calledBy },
  });
  await prisma.householdStay.create({
    data: { projectId, familyGroupId, needsRoom: "yes", wishes: word },
  });
  const journey = await prisma.travelSegment.create({
    data: {
      ...{ projectId, familyGroupId, direction: "arrival", mode: "flight" },
      ...{ number: "6E 2131", fromPlace: word, travelDate: new Date(TODAY), notes: word },
      travellers: { create: [{ guestId: rohan }, { guestId: asha }] },
    },
  });
  const car = await prisma.vehicle.create({ data: { projectId, name: "Van", seatCapacity: 6 } });
  await prisma.transfer.create({
    data: {
      ...{ projectId, vehicleId: car.id, direction: "arrival", durationMinutes: 60 },
      ...{ transferDate: new Date(TODAY), transferTime: new Date("1970-01-01T09:00:00Z") },
      passengers: { create: [{ guestId: rohan }, { guestId: asha }] },
    },
  });
  const sent = { recipientType: "guest", recipientId: rohan, channel: "email" } as const;
  const messageId = `${randomUUID()}@example.com`;
  await prisma.notification.create({
    data: {
      ...sent,
      templateKey: TEMPLATE,
      status: "sent",
      providerRef: `<${messageId}>`,
    },
  });
  await prisma.webhookEvent.create({
    data: {
      ...{ provider: "resend", eventId: randomUUID(), eventType: EVENT },
      payload: { type: "email.delivered", data: { message_id: messageId, to: [mail(word)] } },
    },
  });
  return journey.id;
}

/** Their link, somebody who asked for help in Rohan's name, and one who has his name and another number. */
async function asked(
  { rooming }: IdentitySuite,
  projectId: string,
  familyGroupId: string,
  word: string,
): Promise<void> {
  const { prisma } = rooming.suite;
  const link = await prisma.rsvpToken.create({
    data: { projectId, linkScope: "household", familyGroupId, tokenHash: randomUUID() },
  });
  await prisma.guestSession.create({
    data: {
      ...{ projectId, rsvpTokenId: link.id, familyGroupId, sessionTokenHash: randomUUID() },
      ...{ startedAt: new Date(), lastSeenAt: new Date() },
    },
  });
  const of = { projectId, rsvpTokenId: link.id } as const;
  await prisma.guestSupportRequest.createMany({
    data: [
      { ...of, requestType: "question", familyGroupId, message: word, answerBy: "call" },
      { ...of, requestType: "match", claimedName: `R ${word}`, claimedPhone: "+919820055501" },
    ],
  });
}

async function knownHome(identity: IdentitySuite, word: string): Promise<KnownHome> {
  const { rooming, given } = identity;
  const { prisma } = rooming.suite;
  const wedding = await identity.scene();
  const { id: functionId } = await rooming.add(wedding.id, { name: `Haldi ${word.length}` });
  const people = await onTheList(identity, wedding, word);
  const guestIds = [people.rohan, people.asha];
  for (const guestId of guestIds)
    await rooming.answer(wedding.id, guestId, functionId, "attending");
  await prisma.rsvpResponse.create({
    data: {
      ...{ projectId: wedding.id, familyGroupId: people.homeId, channel: "phone" },
      ...{ submittedAt: new Date(), capturedByUserId: given.userId },
      payload: { answers: [], needs: guestIds },
    },
  });
  const [room] = await rooming.rooms(wedding.id, ["201"]);
  const roomId = room?.id ?? "";
  const put = await rooming.board(rooming.rsvp.subject, "put", wedding.id, `/${roomId}/people`, {
    guestIds,
  });
  expect(put.status, JSON.stringify(put.body)).toBe(200);
  const journeyId = await sinceThen(identity, wedding.id, people, word);
  await asked(identity, wedding.id, people.homeId, word);
  // Two of Rohan's, the second in the place of the first, and one of Asha's that has a name of its own.
  await wedding.kept(people.rohan);
  await wedding.kept(people.rohan);
  const other = {
    kind: "other",
    otherName: word,
    reference: "b456",
    issuingCountry: word,
    expiresOn: null,
  };
  await wedding.kept(people.asha, { ...other, hasConsent: true });
  return { wedding, ...people, functionId, roomId, journeyId };
}
