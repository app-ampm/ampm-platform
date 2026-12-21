import type { HotelMergePreview } from "@ampm/core";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixture } from "./hotel-documents-suite.js";
import { CONTACT, draftCalls, firstSave, PROPERTY } from "./hotel-form-draft-suite.js";
import { fileCalls, fileRegistration } from "./hotel-form-files-suite.js";
import { decider, mergeCalls } from "./hotel-form-merge-suite.js";
import {
  freshMobile,
  signIn,
  startFormSuite,
  stopFormSuite,
  type FormSuite,
} from "./hotel-form-suite.js";
import { newSuiteHotel, requestCalls, secretOf } from "./hotel-info-requests-suite.js";

/*
 * A form reopened after a merge that filed its document and photo on the hotel (plan §4.6 Reopen): the
 * files AMPM already has need no second decision and stay as they are, one the hotel adds is offered, the
 * second merge goes through, and every file still opens from the request. Synthetic data only.
 */
describe("A reopened form with files (e2e, D-269)", () => {
  let suite: FormSuite;
  const form = draftCalls(() => suite);
  const staff = requestCalls(() => suite);
  const files = fileCalls(() => suite);
  const calls = mergeCalls(() => suite);
  const decide = decider(() => suite);
  let storageDir: string;

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-hf-reopen-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    suite = await startFormSuite("e2e-hf-reopen-");
  });

  afterAll(async () => {
    await stopFormSuite(suite);
    await rm(storageDir, { recursive: true, force: true });
  });

  /** Sends a fact sheet under its own id. */
  async function sendSheet(token: string, name: string): Promise<string> {
    const fileId = randomUUID();
    const pdf = await fixture(name);
    await files.register(token, fileRegistration(fileId, pdf)).expect(201);
    await files.send(token, fileId, pdf).expect(200);
    return fileId;
  }

  /** Sends a photo of the property. */
  async function sendPhoto(token: string): Promise<string> {
    const fileId = randomUUID();
    const jpeg = await fixture("pillow-12.2.0.jpg");
    const photo = { slot: "photo_property", name: "e2e-lobby.jpg", type: "image/jpeg" };
    await files.register(token, fileRegistration(fileId, jpeg, photo)).expect(201);
    await files.send(token, fileId, jpeg).expect(200);
    return fileId;
  }

  /** Applies the review, every open item decided. */
  async function applyReview(id: string) {
    const preview = await decide(id);
    expect(preview.blockers).toEqual([]);
    const merged = await calls.merge("ht", id, {
      planHash: preview.planHash,
      seen: preview.seen,
    });
    expect(merged.body.error).toBeUndefined();
    expect(merged.status).toBe(200);
    return merged.body.data;
  }

  /** A draft hotel's form merged with a fact sheet and a photo, then reopened for the hotel. */
  async function mergedThenReopened(suffix: string) {
    const hotelId = await newSuiteHotel(suite, suffix, { status: "draft" });
    const created = await staff
      .create("sa", { target: "existing", hotelId, isTest: true })
      .expect(201);
    const id: string = created.body.data.request.id;
    const secret = secretOf(created.body.data.link.url);
    const { sessionToken } = await signIn(suite, secret, freshMobile());
    await form.save(sessionToken, "property", firstSave(PROPERTY)).expect(200);
    await form.save(sessionToken, "contact", firstSave(CONTACT)).expect(200);
    const sheetId = await sendSheet(sessionToken, "reportlab-5.0.0-plain.pdf");
    const photoId = await sendPhoto(sessionToken);
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
    await calls.claim("ht", id).expect(200);
    expect(await applyReview(id)).toMatchObject({ documentsAdopted: 1, photosAdopted: 1 });
    await calls.reopen("ht", id).expect(200);
    return { id, hotelId, sessionToken, sheetId, photoId };
  }

  const itemOf = (preview: HotelMergePreview, key: string) =>
    preview.items.find((item) => item.key === key);

  it("merges again without asking about the files AMPM already has, and leaves them as they are", async () => {
    const { id, hotelId, sessionToken, sheetId, photoId } = await mergedThenReopened("again");
    const before = await suite.prisma.hotelInfoRequestFile.findMany({
      where: { requestId: id },
      orderBy: { id: "asc" },
      select: { id: true, adoptedAt: true, declinedAt: true },
    });
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
    await calls.claim("ht", id).expect(200);

    const open: HotelMergePreview = (await calls.preview("ht", id).expect(200)).body.data;
    for (const key of [`file:${sheetId}`, `photo:${photoId}`]) {
      expect(itemOf(open, key)).toMatchObject({ isSame: true, options: [], resolved: null });
    }
    expect(await applyReview(id)).toMatchObject({ documentsAdopted: 0, documentsDeclined: 0 });

    const after = await suite.prisma.hotelInfoRequestFile.findMany({
      where: { requestId: id },
      orderBy: { id: "asc" },
      select: { id: true, adoptedAt: true, declinedAt: true },
    });
    expect(after).toEqual(before);
    const owned = { ownerType: "hotel" as const, ownerId: hotelId };
    expect(await suite.prisma.document.count({ where: owned })).toBe(1);
    expect(await suite.prisma.mediaAsset.count({ where: owned })).toBe(1);
  });

  it("offers a file the hotel adds after the reopen, beside the one AMPM has", async () => {
    const { id, hotelId, sessionToken, sheetId } = await mergedThenReopened("added");
    const newer = await sendSheet(sessionToken, "keynote-14.4.pdf");
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
    await calls.claim("ht", id).expect(200);

    const open: HotelMergePreview = (await calls.preview("ht", id).expect(200)).body.data;
    expect(itemOf(open, `file:${sheetId}`)).toMatchObject({ isSame: true });
    expect(itemOf(open, `file:${newer}`)).toMatchObject({ isSame: false, resolved: null });
    expect(await applyReview(id)).toMatchObject({ documentsAdopted: 1 });
    const owned = { ownerType: "hotel" as const, ownerId: hotelId };
    expect(await suite.prisma.document.count({ where: owned })).toBe(2);
  });

  it("opens a document and a photo from the request after the merge filed them on the hotel", async () => {
    const { id, sheetId, photoId } = await mergedThenReopened("opens");
    for (const fileId of [sheetId, photoId]) {
      const link = await calls.fileLink("ht", id, fileId);
      expect(link.status).toBe(201);
      expect(link.body.data.url).toEqual(expect.any(String));
    }
    await calls.fileLink("ht", id, randomUUID()).expect(404);
  });
});
