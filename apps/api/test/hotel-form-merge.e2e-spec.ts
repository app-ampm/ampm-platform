import type { HotelMergeItem, HotelMergePreview, HotelReviewDraft } from "@ampm/core";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixture } from "./hotel-documents-suite.js";
import { CONTACT, draftCalls, firstSave, PROPERTY } from "./hotel-form-draft-suite.js";
import {
  freshMobile,
  signIn,
  startFormSuite,
  stopFormSuite,
  testLink,
  type FormSuite,
} from "./hotel-form-suite.js";
import { fileCalls, fileRegistration } from "./hotel-form-files-suite.js";
import { newSuiteHotel, requestCalls, secretOf, type Role } from "./hotel-info-requests-suite.js";

/*
 * The merge of a hotel's form into the catalogue, end to end (D-198; plan §4.6, §7.2), against the test
 * database: the preview, the review draft over its version, Apply writing a new hotel (as a draft) with its
 * contact and a hotel_form verification dated to the submission, the change log, the merged request and
 * its event; a repeat of the same plan answered from the stored summary; and the refusals: a role without
 * approve, a request not claimed, a stale draft, undecided items, another plan, and a staff edit since the
 * preview, named in the 409. Synthetic data only.
 */
describe("Merging a hotel form (e2e, D-198)", () => {
  let suite: FormSuite;
  const form = draftCalls(() => suite);
  const staff = requestCalls(() => suite);

  function mergeCalls() {
    const http = () => request(suite.app.getHttpServer());
    const as = (role: Role) => suite.bearer[role];
    const base = (id: string) => `/hotels-admin/info-requests/${id}`;
    return {
      claim: (role: Role, id: string) =>
        http()
          .post(`${base(id)}/claim`)
          .set("Authorization", as(role)),
      preview: (role: Role, id: string) =>
        http()
          .post(`${base(id)}/merge-preview`)
          .set("Authorization", as(role)),
      saveDraft: (role: Role, id: string, body: object) =>
        http()
          .put(`${base(id)}/review-draft`)
          .set("Authorization", as(role))
          .send(body),
      merge: (role: Role, id: string, body: object) =>
        http()
          .post(`${base(id)}/merge`)
          .set("Authorization", as(role))
          .send(body),
    };
  }
  const calls = mergeCalls();

  const files = fileCalls(() => suite);
  let storageDir: string;

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-hf-merge-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    suite = await startFormSuite("e2e-hf-merge-");
  });

  afterAll(async () => {
    await stopFormSuite(suite);
    await rm(storageDir, { recursive: true, force: true });
  });

  /** Submits the form behind a link's secret with the property and one contact. */
  async function submit(secret: string): Promise<void> {
    const { sessionToken } = await signIn(suite, secret, freshMobile());
    await form.save(sessionToken, "property", firstSave(PROPERTY)).expect(200);
    await form.save(sessionToken, "contact", firstSave(CONTACT)).expect(200);
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
  }

  /** A submitted request for a new hotel, claimed by the Hotel team. */
  async function claimedNew(): Promise<string> {
    const link = await testLink(suite);
    await submit(link.secret);
    await calls.claim("ht", link.id).expect(200);
    return link.id;
  }

  /** A submitted request for an existing draft hotel (a test request needs one), claimed by the Hotel team. */
  async function claimedExisting(suffix: string): Promise<{ id: string; hotelId: string }> {
    const hotelId = await newSuiteHotel(suite, suffix, { status: "draft" });
    const created = await staff
      .create("sa", { target: "existing", hotelId, isTest: true })
      .expect(201);
    await submit(secretOf(created.body.data.link.url));
    const id: string = created.body.data.request.id;
    await calls.claim("ht", id).expect(200);
    return { id, hotelId };
  }

  /** The option a test reviewer picks for an undecided item. */
  function pick(item: HotelMergeItem): HotelMergeItem["options"][number] | undefined {
    return (["take", "create", "adopt"] as const).find((option) => item.options.includes(option));
  }

  /** A draft deciding every undecided item, the first new contact made primary. */
  function decideAll(
    preview: HotelMergePreview,
    extra: Partial<HotelReviewDraft> = {},
  ): HotelReviewDraft {
    const decisions: HotelReviewDraft["decisions"] = {};
    const isNew = preview.hotelId === null;
    const open = preview.items.filter(
      (entry) => entry.resolved === null || (isNew && entry.kind === "contact"),
    );
    for (const item of open) {
      const decision = item.resolved ?? pick(item);
      if (decision === undefined) continue;
      const isPrimary = item.kind === "contact" && decision === "create" && isNew;
      decisions[item.key] = { decision, valueHash: item.valueHash, makePrimary: isPrimary || null };
    }
    return { decisions, verify: ["profile"], ...extra };
  }

  /** Saves a draft over the preview's version and answers the preview it returns. */
  async function decide(
    id: string,
    extra: Partial<HotelReviewDraft> = {},
  ): Promise<HotelMergePreview> {
    const before: HotelMergePreview = (await calls.preview("ht", id).expect(200)).body.data;
    const body = { baseVersion: before.reviewVersion, draft: decideAll(before, extra) };
    return (await calls.saveDraft("ht", id, body).expect(200)).body.data;
  }

  it("merges a new hotel: a draft hotel, its contact, a verification, the log, and the merged request", async () => {
    const id = await claimedNew();
    const slug = `${suite.prefix}lake-palace`;
    const preview = await decide(id, { newHotel: { destinationId: suite.destinationId, slug } });
    expect(preview).toMatchObject({
      reviewVersion: 1,
      hotelId: null,
      canMerge: true,
      blockers: [],
    });
    expect(preview.items.find((item) => item.key === "field:name")).toMatchObject({
      isIdentity: true,
    });

    const merged = await calls.merge("ht", id, { planHash: preview.planHash, seen: preview.seen });
    expect(merged.status).toBe(200);
    const summary = merged.body.data;
    expect(summary).toMatchObject({
      requestId: id,
      isNewHotel: true,
      contactsCreated: 1,
      verified: ["profile"],
    });

    const hotel = await suite.prisma.hotel.findUniqueOrThrow({ where: { id: summary.hotelId } });
    expect(hotel).toMatchObject({
      name: PROPERTY.name,
      slug,
      status: "draft",
      destinationId: suite.destinationId,
    });
    const contacts = await suite.prisma.hotelContact.findMany({ where: { hotelId: hotel.id } });
    expect(contacts).toEqual([
      expect.objectContaining({ name: "E2E Synthetic Sales", isPrimary: true }),
    ]);

    const row = await suite.prisma.hotelInfoRequest.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({
      status: "merged",
      hotelId: hotel.id,
      mergePlanHash: preview.planHash,
    });
    expect(row.statusOnlyUntil?.getTime()).toBeGreaterThan(row.mergedAt?.getTime() ?? Infinity);
    const verification = await suite.prisma.hotelVerification.findFirstOrThrow({
      where: { hotelId: hotel.id },
    });
    expect(verification).toMatchObject({
      source: "hotel_form",
      requestId: id,
      fieldGroup: "profile",
    });
    expect(verification.verifiedAt?.getTime()).toBe(row.submittedAt?.getTime());

    const changes = await suite.prisma.hotelInfoRequestChange.findMany({
      where: { requestId: id },
    });
    const logged = new Set(changes.map((change) => change.entityType));
    expect([...logged].sort()).toEqual(["contact", "hotel", "verification"]);
    expect(
      changes.every(
        (change) => change.hotelId === hotel.id && change.revision === preview.revision,
      ),
    ).toBe(true);
    await suite.prisma.hotelInfoRequestEvent.findFirstOrThrow({
      where: { requestId: id, eventType: "merged" },
    });

    const again = await calls
      .merge("ht", id, { planHash: preview.planHash, seen: preview.seen })
      .expect(200);
    expect(again.body.data).toEqual(summary);
    await calls.merge("ht", id, { planHash: "f".repeat(64), seen: preview.seen }).expect(409);
  });

  it("refuses a role without approve, an unclaimed request, a stale draft and undecided items", async () => {
    const link = await testLink(suite);
    await submit(link.secret);
    const unclaimed = { planHash: "a".repeat(64), seen: { hotel: null, contacts: [] } };
    await calls.merge("ht", link.id, unclaimed).expect(409);
    await calls.claim("ht", link.id).expect(200);

    const open: HotelMergePreview = (await calls.preview("ht", link.id).expect(200)).body.data;
    expect(open.canMerge).toBe(false);
    expect(open.blockers.map((note) => note.code)).toContain("undecided");
    const body = { planHash: open.planHash, seen: open.seen };
    await calls.merge("sm", link.id, body).expect(403);
    const blocked = await calls.merge("ht", link.id, body).expect(409);
    expect(blocked.body.error.details.length).toBeGreaterThan(0);

    const draft = { baseVersion: open.reviewVersion, draft: decideAll(open) };
    await calls.saveDraft("sm", link.id, draft).expect(403);
    await calls.saveDraft("ht", link.id, draft).expect(200);
    await calls.saveDraft("ht", link.id, draft).expect(409);
  });

  it("names a staff edit made since the preview, then merges an existing hotel from a fresh preview", async () => {
    const { id, hotelId } = await claimedExisting("merge-stale");
    const preview = await decide(id);
    expect(preview).toMatchObject({ hotelId, hotelStatus: "draft", canMerge: true });
    await suite.prisma.hotel.update({
      where: { id: hotelId },
      data: { name: "E2E Renamed Meanwhile" },
    });

    const stale = await calls
      .merge("ht", id, { planHash: preview.planHash, seen: preview.seen })
      .expect(409);
    expect(stale.body.error.details).toEqual([expect.objectContaining({ path: "hotel" })]);
    expect((await suite.prisma.hotelInfoRequest.findUniqueOrThrow({ where: { id } })).status).toBe(
      "in_review",
    );

    const fresh: HotelMergePreview = (await calls.preview("ht", id).expect(200)).body.data;
    const merged = await calls
      .merge("ht", id, { planHash: fresh.planHash, seen: fresh.seen })
      .expect(200);
    expect(merged.body.data).toMatchObject({ hotelId, isNewHotel: false });
    const hotel = await suite.prisma.hotel.findUniqueOrThrow({ where: { id: hotelId } });
    expect(hotel).toMatchObject({ name: PROPERTY.name, status: "draft" });
    const audit = await suite.prisma.auditEvent.findFirstOrThrow({
      where: { entityId: hotelId, entityType: "hotel", action: "update" },
    });
    expect(audit.afterJson).toMatchObject({ changedFields: expect.arrayContaining(["name"]) });
  });

  it("re-owns an adopted fact sheet onto the hotel under its month's title, and marks the file adopted", async () => {
    const link = await testLink(suite);
    const { sessionToken } = await signIn(suite, link.secret, freshMobile());
    await form.save(sessionToken, "property", firstSave(PROPERTY)).expect(200);
    await form.save(sessionToken, "contact", firstSave(CONTACT)).expect(200);
    const pdf = await fixture("reportlab-5.0.0-plain.pdf");
    const fileId = randomUUID();
    await files.register(sessionToken, fileRegistration(fileId, pdf)).expect(201);
    await files.send(sessionToken, fileId, pdf).expect(200);
    const asOf = firstSave({ factSheetAsOf: "2026-11" });
    await form.save(sessionToken, "fact_sheet_media", asOf).expect(200);
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
    await calls.claim("ht", link.id).expect(200);

    const slug = `${suite.prefix}fact-sheet`;
    const preview = await decide(link.id, {
      newHotel: { destinationId: suite.destinationId, slug },
    });
    expect(preview.items.find((item) => item.key === `file:${fileId}`)).toMatchObject({
      kind: "file",
      resolved: "adopt",
    });
    const body = { planHash: preview.planHash, seen: preview.seen };
    const summary = (await calls.merge("ht", link.id, body).expect(200)).body.data;
    expect(summary).toMatchObject({ documentsAdopted: 1, documentsDeclined: 0 });

    const file = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({
      where: { id: fileId },
    });
    expect(file.adoptedAt).not.toBeNull();
    const document = await suite.prisma.document.findFirstOrThrow({
      where: { ownerType: "hotel", ownerId: summary.hotelId },
    });
    expect(document.title).toBe("Fact sheet (as of November 2026)");
    const logged = await suite.prisma.hotelInfoRequestChange.findFirstOrThrow({
      where: { requestId: link.id, entityType: "document" },
    });
    expect(logged).toMatchObject({ entityId: document.id, decision: "adopt", field: "fact_sheet" });
  });
});
