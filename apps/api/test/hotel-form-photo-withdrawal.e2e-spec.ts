import type { HotelMergePreview } from "@ampm/core";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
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
 * A withdrawn permission to show photos (7.5; plan §9.3 "Withdrawal"), end to end: withdrawn before the
 * merge, the review reads it as withdrawn and no photo of the request can be shown to clients; withdrawn
 * after a merge that showed a photo, the photo's rights go back to `consent_required`, which takes it out
 * of every client view at once and flags it for staff, with its audit and a count on the history's event.
 * Synthetic data only.
 */
describe("A withdrawn permission to show photos (e2e, 7.5)", () => {
  let suite: FormSuite;
  const form = draftCalls(() => suite);
  const staff = requestCalls(() => suite);
  const files = fileCalls(() => suite);
  const calls = mergeCalls(() => suite);
  const decide = decider(() => suite);
  let storageDir: string;

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-hf-photo-withdraw-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    suite = await startFormSuite("e2e-hf-photo-wd-");
  });

  afterAll(async () => {
    await stopFormSuite(suite);
    await rm(storageDir, { recursive: true, force: true });
  });

  const ROOM = { unitType: "room", size: { unit: "sqft", value: 450 }, maxOccupancy: 3 };

  /** A claimed request whose submitter answered Yes to 7.5 and sent one room with one photo. */
  async function claimedWithPhoto(suffix: string): Promise<{
    id: string;
    sessionToken: string;
    roomRow: string;
    photoId: string;
  }> {
    const hotelId = await newSuiteHotel(suite, suffix, { status: "draft" });
    const created = await staff
      .create("sa", { target: "existing", hotelId, isTest: true })
      .expect(201);
    const { sessionToken } = await signIn(
      suite,
      secretOf(created.body.data.link.url),
      freshMobile(),
    );
    const roomRow = randomUUID();
    const photoId = randomUUID();
    await form.save(sessionToken, "property", firstSave(PROPERTY)).expect(200);
    await form.save(sessionToken, "contact", firstSave(CONTACT)).expect(200);
    const rooms = { rows: [{ rowId: roomRow, name: "E2E Lake Suite", roomCount: 4, ...ROOM }] };
    await form.save(sessionToken, "rooms", firstSave(rooms)).expect(200);
    const jpeg = await fixture("pillow-12.2.0.jpg");
    const photo = { slot: "photo_room", rowId: roomRow, name: "e2e-lake.jpg", type: "image/jpeg" };
    await files.register(sessionToken, fileRegistration(photoId, jpeg, photo)).expect(201);
    await files.send(sessionToken, photoId, jpeg).expect(200);
    await form.submit(sessionToken, await form.reviewedBody(sessionToken, "yes")).expect(200);
    const id: string = created.body.data.request.id;
    await calls.claim("ht", id).expect(200);
    return { id, sessionToken, roomRow, photoId };
  }

  const withdrawDisplay = (sessionToken: string) =>
    form.withdraw(sessionToken, { kind: "display_authorisation", requestRemoval: false });

  const submissionOf = async (id: string) =>
    (
      await request(suite.app.getHttpServer())
        .get(`/hotels-admin/info-requests/${id}/submission`)
        .set("Authorization", suite.bearer.ht)
        .expect(200)
    ).body.data;

  /** Creates the room and adopts the photo, shown to clients when `show` is true. */
  const photoDecisions =
    (roomRow: string, photoId: string, show: boolean) => (preview: HotelMergePreview) => {
      const hash = (key: string) => preview.items.find((item) => item.key === key)?.valueHash ?? "";
      return {
        verify: ["profile" as const, "rooms" as const],
        decisions: {
          [`room:${roomRow}`]: { decision: "create" as const, valueHash: hash(`room:${roomRow}`) },
          [`photo:${photoId}`]: {
            decision: "adopt" as const,
            valueHash: hash(`photo:${photoId}`),
            showToClients: show,
          },
        },
      };
    };

  it("reads a 7.5 withdrawn before the merge as withdrawn, and lets no photo be shown", async () => {
    const { id, sessionToken, roomRow, photoId } = await claimedWithPhoto("wd-before");
    await withdrawDisplay(sessionToken).expect(200);

    expect((await submissionOf(id)).photoPermission).toBe("withdrawn");
    const open: HotelMergePreview = (await calls.preview("ht", id).expect(200)).body.data;
    expect(open.photoPermission).toBe("withdrawn");
    expect(open.items.find((item) => item.key === `photo:${photoId}`)).toMatchObject({
      isShowable: false,
    });

    const shown = await decide(id, photoDecisions(roomRow, photoId, true));
    expect(shown.blockers.map((blocker) => blocker.code)).toContain("not_showable");
  });

  it("flags a photo shown to clients when 7.5 is withdrawn after the merge", async () => {
    const { id, sessionToken, roomRow, photoId } = await claimedWithPhoto("wd-after");
    const preview = await decide(id, photoDecisions(roomRow, photoId, true));
    expect(preview.blockers).toEqual([]);
    const merged = { planHash: preview.planHash, seen: preview.seen };
    await calls.merge("ht", id, merged).expect(200);
    const file = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({
      where: { id: photoId },
    });
    const assetId = file.mediaId ?? "";
    const before = await suite.prisma.mediaAsset.findUniqueOrThrow({ where: { id: assetId } });
    expect(before).toMatchObject({ visibility: "client", rightsStatus: "licensed" });

    await withdrawDisplay(sessionToken).expect(200);

    const after = await suite.prisma.mediaAsset.findUniqueOrThrow({ where: { id: assetId } });
    expect(after).toMatchObject({ visibility: "client", rightsStatus: "consent_required" });
    const audits = await suite.prisma.auditEvent.findMany({
      where: { entityType: "media_asset", entityId: assetId },
      orderBy: { occurredAt: "asc" },
    });
    // The hotel person withdrew, so the image keeps ids and the changed field's name, no value (D-189 §6).
    expect(audits.at(-1)).toMatchObject({
      action: "update",
      actorType: "guest_token",
      afterJson: {
        ownerId: before.ownerId,
        subjectId: before.subjectId,
        changedFields: ["rightsStatus"],
      },
    });
    const event = await suite.prisma.hotelInfoRequestEvent.findFirstOrThrow({
      where: { requestId: id, eventType: "consent_withdrawn" },
    });
    expect(event.detail).toEqual({ kind: "display_authorisation", photosFlagged: 1 });
    expect((await submissionOf(id)).photoPermission).toBe("withdrawn");
  });
});
