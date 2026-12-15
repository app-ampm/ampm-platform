import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { HOTEL_FORM_FILE_ERRORS, UPLOAD_REFUSAL_MESSAGES } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { HotelFormFileSweepService } from "../src/modules/hotels/hotel-form/hotel-form-file-sweep.service.js";
import { fixture } from "./hotel-documents-suite.js";
import { draftCalls, firstSave } from "./hotel-form-draft-suite.js";
import { fileCalls, fileRegistration } from "./hotel-form-files-suite.js";
import {
  freshMobile,
  signIn,
  startFormSuite,
  stopFormSuite,
  testLink,
  type FormSuite,
  type IssuedLink,
} from "./hotel-form-suite.js";

/*
 * The hotel form's files against the test database and a scratch storage folder (D-197 §3): a fact sheet
 * and a photo registered, sent and kept, the draft listing them and counting the fact sheet section
 * complete once its month is saved; bytes of another size and a Word file refused; a removal that keeps
 * the bytes; staff's 15-minute link to a kept file; and the hourly expiry of a file never sent, kept as
 * an expired record.
 */

/** A floor plan: a PDF slot with room for every test past the fact sheet's two. */
const PLAN = { slot: "floor_plan", name: "e2e-floor-plan.pdf" };

interface Kept {
  readonly id: string;
  readonly status: string;
  readonly thumbnailUrl: string | null;
}

describe("The hotel form's files (e2e, D-197)", () => {
  let suite: FormSuite;
  let link: IssuedLink;
  let token: string;
  let storageDir: string;
  let pdf: Buffer;
  let jpeg: Buffer;
  const files = fileCalls(() => suite);
  const { draft, save } = draftCalls(() => suite);

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-hf-files-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    suite = await startFormSuite("e2e-hf-files-");
    link = await testLink(suite);
    ({ sessionToken: token } = await signIn(suite, link.secret, freshMobile()));
    pdf = await fixture("reportlab-5.0.0-plain.pdf");
    jpeg = await fixture("pillow-12.2.0.jpg");
  });

  afterAll(async () => {
    await stopFormSuite(suite);
    await rm(storageDir, { recursive: true, force: true });
  });

  /** Registers and sends a file, answering its view once kept. */
  async function keep(bytes: Buffer, overrides: object = {}): Promise<Kept> {
    const id = randomUUID();
    await files.register(token, fileRegistration(id, bytes, overrides)).expect(201);
    const sent = await files.send(token, id, bytes).expect(200);
    return sent.body.data;
  }

  it("keeps a fact sheet registered twice, and counts its section complete once the month is saved too", async () => {
    const id = randomUUID();
    const first = await files.register(token, fileRegistration(id, pdf)).expect(201);
    const again = await files.register(token, fileRegistration(id, pdf)).expect(201);
    expect(again.body.data).toEqual(first.body.data); // a retried register answers the same file
    await files.register(token, fileRegistration(id, jpeg)).expect(409);
    const sheet: Kept = (await files.send(token, id, pdf).expect(200)).body.data;
    expect(sheet.status).toBe("stored");
    await save(token, "fact_sheet_media", firstSave({ factSheetAsOf: "2026-11" })).expect(200);
    const shown = (await draft(token).expect(200)).body.data;
    expect(shown.files.map((file: Kept) => [file.id, file.status])).toContainEqual([
      sheet.id,
      "stored",
    ]);
    expect(shown.sections.fact_sheet_media.isComplete).toBe(true);
    expect(shown.fileBudgets.documents.used).toBe(1);
    const row = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({
      where: { id: sheet.id },
    });
    expect(row).toMatchObject({ detectedType: "pdf", sizeBytes: pdf.length });
    expect(row.documentId).not.toBeNull();
  });

  it("keeps a photo with a thumbnail, and a replacement retires the photo it replaces", async () => {
    const photo = { slot: "photo_property", name: "e2e-lobby.jpg", type: "image/jpeg" };
    const first = await keep(jpeg, photo);
    expect(first.thumbnailUrl).toEqual(expect.any(String));
    const second = await keep(jpeg, { ...photo, replacesFileId: first.id });
    const shown = (await draft(token).expect(200)).body.data;
    const ids = shown.files.map((file: Kept) => file.id);
    expect(ids).toContain(second.id);
    expect(ids).not.toContain(first.id);
    const retired = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(retired.removedAt).not.toBeNull();
  });

  it("refuses bytes of another size, keeping the file waiting, and marks a Word file rejected", async () => {
    const id = randomUUID();
    await files.register(token, fileRegistration(id, pdf, PLAN)).expect(201);
    const short = await files.send(token, id, pdf.subarray(0, 100)).expect(400);
    expect(short.body.error.message).toBe(HOTEL_FORM_FILE_ERRORS.sizeMismatch);
    await files.send(token, id, pdf).expect(200);
    const word = await fixture("pages-14.4.docx");
    const wordId = randomUUID();
    const named = { slot: "food_menu", name: "e2e-menu.docx", type: null };
    await files.register(token, fileRegistration(wordId, word, named)).expect(201);
    const refused = await files.send(token, wordId, word).expect(415);
    expect(refused.body.error.message).toBe(UPLOAD_REFUSAL_MESSAGES.word_document);
    const row = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({
      where: { id: wordId },
    });
    expect(row).toMatchObject({ status: "rejected", rejectionReason: "word_document" });
  });

  it("removes a kept file, keeping what was kept, and audits it", async () => {
    const sheet = await keep(pdf, PLAN);
    await files.remove(token, sheet.id).expect(200, { data: { id: sheet.id, removed: true } });
    const shown = (await draft(token).expect(200)).body.data;
    expect(shown.files.map((file: Kept) => file.id)).not.toContain(sheet.id);
    const row = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({
      where: { id: sheet.id },
    });
    expect(row.removedAt).not.toBeNull();
    expect(await suite.prisma.document.count({ where: { id: row.documentId ?? "" } })).toBe(1);
    const audits = await suite.prisma.auditEvent.findMany({ where: { entityId: sheet.id } });
    expect(audits.map((audit) => audit.action).sort()).toEqual(["create", "delete", "update"]);
    await files.remove(token, sheet.id).expect(404);
  });

  it("gives the Hotel team a 15-minute link to a kept file, and a Sales Manager none", async () => {
    const sheet = await keep(pdf, PLAN);
    const http = () => request(suite.app.getHttpServer());
    const path = `/hotels-admin/info-requests/${link.id}/files/${sheet.id}/link`;
    const minted = await http().post(path).set("Authorization", suite.bearer.ht).expect(201);
    const minutes = (Date.parse(minted.body.data.expiresAt) - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);
    await http().post(path).set("Authorization", suite.bearer.sm).expect(403);
  });

  it("expires a file registered and never sent, once its time is past", async () => {
    const id = randomUUID();
    await files.register(token, fileRegistration(id, pdf, PLAN)).expect(201);
    await suite.prisma.hotelInfoRequestFile.update({
      where: { id },
      data: { registeredUntil: new Date(Date.now() - 60_000) },
    });
    expect(await suite.app.get(HotelFormFileSweepService).run(new Date())).toBeGreaterThanOrEqual(
      1,
    );
    const row = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe("expired"); // kept as a record: nothing is deleted automatically
    await files.send(token, id, pdf).expect(404); // gone from the form, as an absent file
  });
});
