import { randomUUID } from "node:crypto";

import { addDays, monthsAfter, type RetentionProposal, type RetentionResult } from "@ampm/core";
import { expect } from "vitest";

import { DemoAccountsRepository } from "../src/modules/crm/accounts/demo-accounts.repository.js";
import { DemoUserService } from "../src/identity/demo-user.service.js";
import { RetentionJob } from "../src/modules/retention/retention-job.service.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../src/storage/storage.types.js";
import { startGuestData, type GuestDataSuite } from "./guest-data-suite.js";
import { PM, SA, TODAY } from "./identity-suite.js";
import type { RoomingSuite } from "./rooming-suite.js";

type Response = ReturnType<RoomingSuite["on"]>;

/** An enquiry that came to nothing, with a call, a demo login and an email about it, all by this name. */
export interface OldLead {
  readonly id: string;
  readonly loginId: string;
}

export interface RetentionSuite {
  readonly data: GuestDataSuite;
  /** The daily look, as if it were this moment. */
  look(now?: Date): Promise<{ readonly proposed: number; readonly unfinished: number }>;
  list(subject?: string): Response;
  /** Those of one wedding or enquiry that wait for an answer. */
  waiting(subjectId: string): Promise<RetentionProposal[]>;
  approve(ids: readonly string[], subject?: string): Response;
  keep(ids: readonly string[], said?: object, subject?: string): Response;
  /** Gives the yes, and answers what became of each. */
  cleared(ids: readonly string[]): Promise<RetentionResult["items"]>;
  /** Moves a wedding, its rooms with it, so that everybody left on this day. */
  ended(projectId: string, day: string): Promise<void>;
  oldLead(name: string, closedOn: string): Promise<OldLead>;
  /** What a wedding holds that names somebody and hangs on nobody of its list, each with this word; its photo's id. */
  besideTheList(projectId: string, word: string): Promise<string>;
  /** The notices to the Super Admins of this kind. */
  told(key: string): Promise<number>;
  close(): Promise<void>;
}

/**
 * Starts the suite of what AMPM holds of its guests (`startGuestData`) with weddings and enquiries of long ago.
 *
 * @example
 * let old: RetentionSuite;
 * beforeAll(async () => (old = await startRetention("E2E-Retention")));
 */
export async function startRetention(tag: string): Promise<RetentionSuite> {
  const data = await startGuestData(tag);
  const { suite } = data.identity.rooming;
  const { prisma, app } = suite;
  const leads: OldLead[] = [];
  const forget = () =>
    prisma.notification.deleteMany({ where: { templateKey: { startsWith: "retention." } } });
  // Another suite's leftovers would be proposed too, and could then no longer be removed.
  await prisma.retentionProposal.deleteMany();
  await forget();

  const approve: RetentionSuite["approve"] = (ids, subject = SA) =>
    suite.call(subject, "post", "/admin/retention/approve", { ids });
  const list: RetentionSuite["list"] = (subject = SA) =>
    suite.call(subject, "get", "/admin/retention");

  return {
    data,
    list,
    approve,
    look: (now) => app.get(RetentionJob).run(now),
    waiting: async (subjectId) => {
      const res = await list();
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const about = { OR: [{ projectId: subjectId }, { leadId: subjectId }] };
      const rows = await prisma.retentionProposal.findMany({
        where: about,
        select: { id: true },
      });
      const its = new Set(rows.map(({ id }) => id));
      return (res.body.data.items as RetentionProposal[]).filter(({ id }) => its.has(id));
    },
    keep: (ids, said = {}, subject = SA) =>
      suite.call(subject, "post", "/admin/retention/keep", {
        ...{ ids, days: 90, reason: "The hotel asked us to wait" },
        ...said,
      }),
    cleared: async (ids) => {
      const res = await approve(ids);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return (res.body.data as RetentionResult).items;
    },
    ended: async (projectId, day) => {
      const last = new Date(day);
      const first = new Date(addDays(day, -2));
      await prisma.weddingProject.update({
        where: { id: projectId },
        data: { dateFrom: first, dateTo: last },
      });
      const data = { checkInDate: first, checkOutDate: last };
      await prisma.roomAllocation.updateMany({ where: { projectId }, data });
    },
    oldLead: async (name, closedOn) => {
      const lead = await makeLead(data, name, closedOn);
      leads.push(lead);
      return lead;
    },
    besideTheList: (projectId, word) => besideTheList(data, projectId, word),
    told: (templateKey) => prisma.notification.count({ where: { templateKey } }),
    close: async () => {
      await prisma.retentionProposal.deleteMany();
      await forget();
      await removeLeads(data, leads);
      await data.close();
    },
  };
}

/** An incident with its photo, a typed owner, a stranger who asked for help, and what a phone sent and AMPM did not take. */
async function besideTheList(
  { identity }: GuestDataSuite,
  projectId: string,
  word: string,
): Promise<string> {
  const { prisma, userId, app } = identity.rooming.suite;
  const actorId = await userId(PM);
  const now = new Date();
  const incident = await prisma.incident.create({
    data: {
      ...{ projectId, category: "medical", severity: "critical", title: `${word} fainted` },
      ...{ description: `Omar ${word}, by the stage`, resolutionNotes: `${word} is well again` },
      ...{ status: "resolved", reportedByUserId: actorId, reportedAt: now, resolvedAt: now },
      ...{ assignedName: `Dr ${word}`, assignedPhone: "+919820055599" },
      updates: {
        create: { kind: "given", happenedAt: now, toName: `Dr ${word}`, body: `For ${word}` },
      },
    },
  });
  const photoId = randomUUID();
  const key = `incident/${incident.id}/${photoId}`;
  await app.get<StorageAdapter>(STORAGE_ADAPTER).putObject(key, Buffer.from("jpeg"), "image/jpeg");
  await prisma.mediaAsset.create({
    data: {
      ...{ id: photoId, ownerType: "incident", ownerId: incident.id, kind: "image" },
      ...{ storageKey: key, mimeType: "image/jpeg", sizeBytes: 4, uploadedBy: actorId },
    },
  });
  const photo = { id: photoId, incidentId: incident.id, takenAt: now, takenByUserId: actorId };
  await prisma.incidentPhoto.create({ data: photo });
  await prisma.lostItem.create({
    data: {
      ...{ projectId, what: "Shawl", place: "Row 2", foundOn: now, foundBy: actorId },
      ...{ status: "claimed", ownerName: `Omar ${word}` },
    },
  });
  const link = await prisma.rsvpToken.create({
    data: { projectId, linkScope: "wedding", tokenHash: randomUUID(), revokedAt: now },
  });
  const claim = { claimedName: `Zoya ${word}`, claimedPhone: "+919820055598" };
  await prisma.guestSupportRequest.create({
    data: { ...claim, requestType: "new_link", projectId, rsvpTokenId: link.id },
  });
  await prisma.phoneChange.create({
    data: {
      ...{
        id: randomUUID(),
        projectId,
        userId: actorId,
        kind: "incident_note",
        recordId: incident.id,
      },
      ...{ happenedAt: now, outcome: "refused", request: { body: { text: word } } },
    },
  });
  return photoId;
}

/** Days that are long enough ago for each kind, by the periods AMPM starts with. */
export const LONG_AGO = {
  /** The guests' twelve months ran out ten days ago. */
  wedding: addDays(monthsAfter(TODAY, -12), -10),
  lead: addDays(monthsAfter(TODAY, -24), -10),
} as const;

async function makeLead(
  { identity }: GuestDataSuite,
  name: string,
  closedOn: string,
): Promise<OldLead> {
  const { suite } = identity.rooming;
  const { prisma, app } = suite;
  const actorId = await suite.userId("local:sm");
  const source = await prisma.leadSource.findFirstOrThrow({ select: { id: true } });
  const phone = `+9190000${String(Date.now()).slice(-5)}`;
  const email = `${name.toLowerCase().replaceAll(" ", ".")}@example.com`;
  const { id } = await prisma.lead.create({
    data: {
      ...{ sourceId: source.id, status: "closed", name, email, phone, ownerUserId: actorId },
      ...{ destinationText: `Near ${name}`, requirements: `For ${name}`, guestEstimate: 200 },
      ...{ contactPreference: "phone", closedReason: `${name} chose another planner` },
      closedAt: new Date(`${closedOn}T06:00:00.000Z`),
      activities: {
        create: {
          ...{ activityType: "questionnaire", occurredAt: new Date(), userId: actorId },
          ...{ summary: `Spoke to ${name}`, questionnaireJson: { who: name } },
        },
      },
    },
  });
  const loginId = await prisma.$transaction(async (tx) => {
    const demoUserId = await app.get(DemoUserService).open({ name, phone, actorId }, tx);
    const of = { leadId: id, name, demoUserId, phone, email, actorId };
    await app.get(DemoAccountsRepository).create(of, tx);
    return demoUserId;
  });
  await prisma.notification.create({
    data: {
      ...{ recipientType: "external", recipientId: id, recipientAddress: email },
      ...{ channel: "email", templateKey: "crm.demo_granted", status: "sent" },
      ...{ entityType: "lead", entityId: id, providerRef: `<${randomUUID()}@example.com>` },
      data: { name },
    },
  });
  return { id, loginId };
}

async function removeLeads({ identity }: GuestDataSuite, leads: readonly OldLead[]): Promise<void> {
  const { prisma } = identity.rooming.suite;
  const leadId = { in: leads.map(({ id }) => id) };
  const userId = { in: leads.map(({ loginId }) => loginId) };
  await prisma.notification.deleteMany({ where: { entityType: "lead", entityId: leadId } });
  await prisma.accountContact.deleteMany({ where: { userId } });
  await prisma.clientAccount.deleteMany({ where: { leadId } });
  await prisma.leadActivity.deleteMany({ where: { leadId } });
  await prisma.lead.deleteMany({ where: { id: leadId } });
  await prisma.session.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { id: userId } });
}
