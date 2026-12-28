import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixture } from "./hotel-documents-suite.js";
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
import { removeAuditEvents } from "./remove-audit-events.js";

const MONTHS_13 = new Date(Date.now() - 400 * 86_400_000);

/** Every file under a folder, however deep. */
async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
}

/**
 * The hotel form's retention clean-ups end to end (Slice 14c, D-201; plan decision 20): nothing is a
 * candidate before its period has run; once it has, the Super Admin approves a category for a request and
 * it is applied (a declined file purged, bytes and all; traces cleared; people masked), and approving it
 * again skips it. Times are moved back in the database; synthetic data only.
 */
describe("Hotel intake: retention clean-ups (e2e)", () => {
  let suite: FormSuite;
  let link: IssuedLink;
  let personId: string;
  let fileId: string;
  let storageDir: string;
  const http = () => request(suite.app.getHttpServer());
  const candidates = async () => {
    const res = await http()
      .get("/admin/hotel-intake/retention-candidates")
      .set("Authorization", suite.bearer.sa)
      .expect(200);
    return res.body.data.candidates.filter(
      (row: { requestId: string }) => row.requestId === link.id,
    );
  };
  const approve = (category: string) =>
    http()
      .post("/admin/hotel-intake/retention-candidates/approve")
      .set("Authorization", suite.bearer.sa)
      .send({ category, requestIds: [link.id] })
      .expect(200);

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-hi-retention-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    suite = await startFormSuite("e2e-hi-retention-");
    link = await testLink(suite);
    const { sessionToken } = await signIn(suite, link.secret, freshMobile());
    const pdf = await fixture("reportlab-5.0.0-plain.pdf");
    fileId = randomUUID();
    const files = fileCalls(() => suite);
    await files.register(sessionToken, fileRegistration(fileId, pdf)).expect(201);
    await files.send(sessionToken, fileId, pdf).expect(200);
    personId = (
      await suite.prisma.hotelInfoRequestPerson.findFirstOrThrow({ where: { requestId: link.id } })
    ).id;
  });

  afterAll(async () => {
    await removeAuditEvents(suite.prisma, { where: { entityId: personId } });
    await stopFormSuite(suite);
    await rm(storageDir, { recursive: true, force: true });
  });

  it("proposes nothing before a period has run, and only to the Super Admin", async () => {
    expect(await candidates()).toEqual([]);
    const denied = await http()
      .get("/admin/hotel-intake/retention-candidates")
      .set("Authorization", suite.bearer.ht);
    expect(denied.status).toBe(404);
    const refused = await http()
      .post("/admin/hotel-intake/retention-candidates/approve")
      .set("Authorization", suite.bearer.ht)
      .send({ category: "traces", requestIds: [link.id] });
    expect([403, 404]).toContain(refused.status);
  });

  it("applies each approved category once its period has run, and skips it after", async () => {
    const { prisma } = suite;
    await prisma.hotelInfoRequestChallenge.updateMany({
      where: { requestId: link.id },
      data: { createdAt: MONTHS_13 },
    });
    await prisma.hotelInfoRequestConsent.updateMany({
      where: { personId },
      data: { recordedAt: MONTHS_13 },
    });
    await prisma.hotelInfoRequestFile.update({
      where: { id: fileId },
      data: { declinedAt: MONTHS_13 },
    });
    await prisma.hotelInfoRequest.update({
      where: { id: link.id },
      data: { expiresAt: MONTHS_13 },
    });

    const found = await candidates();
    const byCategory = Object.fromEntries(
      found.map((row: { category: string }) => [row.category, row]),
    );
    expect(Object.keys(byCategory).sort()).toEqual(["declined_files", "expired_people", "traces"]);
    expect(byCategory.declined_files).toMatchObject({ files: 1 });
    expect(byCategory.expired_people).toMatchObject({ people: 1 });
    expect(byCategory.traces.traces).toBeGreaterThan(0);

    expect(await filesUnder(storageDir)).not.toEqual([]);
    const declined = await approve("declined_files");
    expect(declined.body.data.items).toEqual([
      { requestId: link.id, outcome: "applied", people: 0, files: 1, traces: 0 },
    ]);
    expect(await filesUnder(storageDir)).toEqual([]);
    const file = await prisma.hotelInfoRequestFile.findUniqueOrThrow({ where: { id: fileId } });
    expect(file.deletedAt).not.toBeNull();

    await approve("traces");
    const consents = await prisma.hotelInfoRequestConsent.findMany({ where: { personId } });
    expect(consents.every((row) => row.ipAddress === null)).toBe(true);

    const masked = await approve("expired_people");
    expect(masked.body.data.items[0]).toMatchObject({ outcome: "applied", people: 1 });
    const person = await prisma.hotelInfoRequestPerson.findUniqueOrThrow({
      where: { id: personId },
    });
    expect(person).toMatchObject({ fullName: "", phone: "" });

    const again = await approve("expired_people");
    expect(again.body.data.items[0]).toMatchObject({ outcome: "skipped" });
    expect(await candidates()).toEqual([]);
  });
});
