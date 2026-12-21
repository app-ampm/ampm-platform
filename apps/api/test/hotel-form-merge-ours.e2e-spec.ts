import { type HotelMergeItem, type HotelMergePreview, withOurs } from "@ampm/core";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CONTACT, draftCalls, firstSave, PROPERTY } from "./hotel-form-draft-suite.js";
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
 * A colleague edits the hotel while its form is reviewed, end to end (D-271; plan §4.6): what they changed
 * is asked about again and never written over, whether the reviewer chose it or it stood by default, was
 * reading an older preview, or merged once before. Synthetic data only.
 */
describe("A colleague's edit during a hotel form's review (e2e, D-271)", () => {
  let suite: FormSuite;
  const form = draftCalls(() => suite);
  const staff = requestCalls(() => suite);
  const calls = mergeCalls(() => suite);
  const decide = decider(() => suite);
  const roomRow = randomUUID();
  const NIGHTS = "field:minNights";
  let storageDir: string;

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-hf-ours-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    suite = await startFormSuite("e2e-hf-ours-");
  });

  afterAll(async () => {
    await stopFormSuite(suite);
    await rm(storageDir, { recursive: true, force: true });
  });

  /** A claimed request for a hotel with 10 nights and 5 rooms, whose form says 12 nights and 9 rooms. */
  async function claimed(suffix: string): Promise<{ id: string; hotelId: string; roomId: string }> {
    const hotelId = await newSuiteHotel(suite, suffix, { status: "draft", minNights: 10 });
    const room = await suite.prisma.hotelRoomCategory.create({
      data: { hotelId, name: "E2E Deluxe Room", roomCount: 5 },
    });
    const created = await staff
      .create("sa", { target: "existing", hotelId, isTest: true })
      .expect(201);
    const link = secretOf(created.body.data.link.url);
    const { sessionToken } = await signIn(suite, link, freshMobile());
    const rooms = { rows: [{ rowId: roomRow, name: "E2E Deluxe Room", roomCount: 9 }] };
    await form.save(sessionToken, "property", firstSave(PROPERTY)).expect(200);
    await form.save(sessionToken, "contact", firstSave(CONTACT)).expect(200);
    await form.save(sessionToken, "booking_terms", firstSave({ minNights: 12 })).expect(200);
    await form.save(sessionToken, "rooms", firstSave(rooms)).expect(200);
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
    const id: string = created.body.data.request.id;
    await calls.claim("ht", id).expect(200);
    return { id, hotelId, roomId: room.id };
  }

  const read = async (id: string): Promise<HotelMergePreview> =>
    (await calls.preview("ht", id).expect(200)).body.data;
  const itemOf = (preview: HotelMergePreview, key: string): HotelMergeItem | undefined =>
    preview.items.find((item) => item.key === key);
  const apply = (id: string, { planHash, seen }: HotelMergePreview) =>
    calls.merge("ht", id, { planHash, seen });

  it("asks again about a field and a room a colleague changed, and merges what is then chosen", async () => {
    const { id, hotelId, roomId } = await claimed("ours-both");
    const preview = await decide(id);
    expect(itemOf(preview, NIGHTS)).toMatchObject({ resolved: "take", isMoved: false });
    expect(itemOf(preview, `room:${roomRow}`)).toMatchObject({ resolved: "take", decision: null });
    await suite.prisma.hotel.update({ where: { id: hotelId }, data: { minNights: 15 } });
    await suite.prisma.hotelRoomCategory.update({ where: { id: roomId }, data: { roomCount: 7 } });
    await apply(id, preview).expect(409);

    const fresh = await read(id);
    expect(fresh.canMerge).toBe(false);
    for (const key of [NIGHTS, `room:${roomRow}`]) {
      expect(itemOf(fresh, key)).toMatchObject({ resolved: null, isMoved: true });
    }
    expect(fresh.items.filter((item) => item.isMoved)).toHaveLength(2);
    await apply(id, fresh).expect(409);

    const valueHash = itemOf(fresh, NIGHTS)?.valueHash ?? "";
    const decisions = {
      ...fresh.draft.decisions,
      [NIGHTS]: { decision: "keep" as const, valueHash },
    };
    const again = await decide(id, { decisions });
    expect(again).toMatchObject({ canMerge: true });
    await apply(id, again).expect(200);
    const hotel = await suite.prisma.hotel.findUniqueOrThrow({ where: { id: hotelId } });
    expect(hotel.minNights).toBe(15);
    const room = await suite.prisma.hotelRoomCategory.findUniqueOrThrow({ where: { id: roomId } });
    expect(room.roomCount).toBe(9);
  });

  it("marks what changed before the choice reached it, from what the reviewer had in front of them", async () => {
    const { id, hotelId } = await claimed("ours-held");
    const held = await read(id);
    await suite.prisma.hotel.update({ where: { id: hotelId }, data: { minNights: 15 } });
    const valueHash = itemOf(held, NIGHTS)?.valueHash ?? "";
    const next = {
      ...held.draft,
      decisions: { [NIGHTS]: { decision: "take" as const, valueHash } },
    };
    const body = { baseVersion: held.reviewVersion, draft: withOurs(held, next) };
    const answer: HotelMergePreview = (await calls.saveDraft("ht", id, body).expect(200)).body.data;
    expect(itemOf(answer, NIGHTS)).toMatchObject({ current: 15, resolved: null, isMoved: true });
  });

  it("holds the choices of a reopened form, except where staff have edited the hotel since", async () => {
    const { id, hotelId } = await claimed("ours-reopened");
    const valueOf = (preview: HotelMergePreview) => ({
      decision: "edit" as const,
      value: 11,
      valueHash: itemOf(preview, NIGHTS)?.valueHash ?? "",
    });
    await apply(
      id,
      await decide(id, (open) => ({ decisions: { [NIGHTS]: valueOf(open) } })),
    ).expect(200);
    await request(suite.app.getHttpServer())
      .post(`/hotels-admin/info-requests/${id}/reopen`)
      .set("Authorization", suite.bearer.sa)
      .expect(200);
    await suite.prisma.hotelInfoRequest.update({ where: { id }, data: { status: "in_review" } });
    expect(itemOf(await read(id), NIGHTS)).toMatchObject({ current: 11, resolved: "edit" });

    await suite.prisma.hotel.update({ where: { id: hotelId }, data: { minNights: 20 } });
    const moved = await read(id);
    expect(moved.items.filter((item) => item.isMoved).map((item) => item.key)).toEqual([NIGHTS]);
    expect(itemOf(moved, NIGHTS)).toMatchObject({ current: 20, resolved: null });
  });
});
