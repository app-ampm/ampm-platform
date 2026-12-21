import type { HotelMergePreview } from "@ampm/core";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixture } from "./hotel-documents-suite.js";
import { CONTACT, draftCalls, firstSave, PROPERTY } from "./hotel-form-draft-suite.js";
import { fileCalls, fileRegistration } from "./hotel-form-files-suite.js";
import { decider, mergeCalls, rowCalls } from "./hotel-form-merge-suite.js";
import {
  freshMobile,
  signIn,
  startFormSuite,
  stopFormSuite,
  type FormSuite,
} from "./hotel-form-suite.js";
import { newSuiteHotel, requestCalls, secretOf } from "./hotel-info-requests-suite.js";

/*
 * Rooms, venues and photos in a hotel form's merge, end to end (D-200; plan §4.6): a matched room updated
 * with only what changed, a new room and venue added, a photo adopted onto the new room and shown to
 * clients, the change log and summary; a room changed since the preview named in the 409; Retire refused
 * while a live rate card prices the row; a photo's row set and refused. Synthetic data only.
 */
describe("Merging a hotel form's rooms, venues and photos (e2e, D-200)", () => {
  let suite: FormSuite;
  const form = draftCalls(() => suite);
  const staff = requestCalls(() => suite);
  const files = fileCalls(() => suite);
  const calls = mergeCalls(() => suite);
  const decide = decider(() => suite);
  let storageDir: string;

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "ampm-hf-merge-rows-"));
    process.env["STORAGE_LOCAL_DIR"] = storageDir;
    suite = await startFormSuite("e2e-hf-rows-");
  });

  afterAll(async () => {
    await stopFormSuite(suite);
    await rm(storageDir, { recursive: true, force: true });
  });

  const ROOM = { unitType: "room", size: { unit: "sqft", value: 450 }, maxOccupancy: 3 };

  /** An existing hotel with a room and a venue, and its claimed request sent with `sections`. */
  async function claimedWithRows(
    suffix: string,
    send: (token: string) => Promise<void>,
  ): Promise<{ id: string; hotelId: string; roomId: string; venueId: string }> {
    const hotelId = await newSuiteHotel(suite, suffix, { status: "draft" });
    const room = await suite.prisma.hotelRoomCategory.create({
      data: { hotelId, name: "E2E Deluxe Room", roomCount: 5, viewLabel: "Garden view" },
    });
    const venue = await suite.prisma.hotelVenue.create({
      data: { hotelId, name: "E2E Old Hall", venueType: "ballroom", isIndoor: true },
    });
    const created = await staff
      .create("sa", { target: "existing", hotelId, isTest: true })
      .expect(201);
    const { sessionToken } = await signIn(
      suite,
      secretOf(created.body.data.link.url),
      freshMobile(),
    );
    await form.save(sessionToken, "property", firstSave(PROPERTY)).expect(200);
    await form.save(sessionToken, "contact", firstSave(CONTACT)).expect(200);
    await send(sessionToken);
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
    const id: string = created.body.data.request.id;
    await calls.claim("ht", id).expect(200);
    return { id, hotelId, roomId: room.id, venueId: venue.id };
  }

  const deluxeRow = randomUUID();
  const gardenRow = randomUUID();
  const lawnRow = randomUUID();
  const photoId = randomUUID();

  /** The rooms and venues the hotel sends, and a photo of its new suite. */
  async function sendRows(token: string): Promise<void> {
    const rooms = {
      rows: [
        { rowId: deluxeRow, name: "E2E Deluxe Room", roomCount: 10, ...ROOM },
        { rowId: gardenRow, name: "E2E Garden Suite", roomCount: 4, ...ROOM },
      ],
    };
    await form.save(token, "rooms", firstSave(rooms)).expect(200);
    const lawn = {
      rowId: lawnRow,
      name: "E2E Sunset Lawn",
      setting: "outdoor",
      area: { unit: "sqm", value: 1200 },
      seated: { min: 200, max: 300 },
      floating: 500,
    };
    await form.save(token, "venues", firstSave({ rows: [lawn] })).expect(200);
    const jpeg = await fixture("pillow-12.2.0.jpg");
    const photo = {
      slot: "photo_room",
      rowId: gardenRow,
      name: "e2e-suite.jpg",
      type: "image/jpeg",
    };
    await files.register(token, fileRegistration(photoId, jpeg, photo)).expect(201);
    await files.send(token, photoId, jpeg).expect(200);
  }

  /** Adds the new room and venue, and adopts the photo shown to clients. */
  const rowDecisions = (preview: HotelMergePreview) => {
    const hash = (key: string) => preview.items.find((item) => item.key === key)?.valueHash ?? "";
    return {
      verify: ["profile" as const, "rooms" as const],
      decisions: {
        [`room:${gardenRow}`]: {
          decision: "create" as const,
          valueHash: hash(`room:${gardenRow}`),
        },
        [`venue:${lawnRow}`]: {
          decision: "create" as const,
          valueHash: hash(`venue:${lawnRow}`),
          venueType: "lawn" as const,
        },
        [`photo:${photoId}`]: {
          decision: "adopt" as const,
          valueHash: hash(`photo:${photoId}`),
          showToClients: true,
        },
      },
    };
  };

  it("updates the matched room, adds the new room and venue, and adopts the photo onto the new room", async () => {
    const { id, hotelId, roomId, venueId } = await claimedWithRows("rows-merge", sendRows);
    const open: HotelMergePreview = (await calls.preview("ht", id).expect(200)).body.data;
    expect(open.rows).toEqual({
      rooms: [{ id: roomId, name: "E2E Deluxe Room" }],
      venues: [{ id: venueId, name: "E2E Old Hall" }],
    });
    expect(open.items.find((item) => item.key === `room:${deluxeRow}`)).toMatchObject({
      match: { by: "name", ids: [roomId] },
    });
    expect(open.items.find((item) => item.key === `venue:${lawnRow}`)).toMatchObject({
      suggestedVenueType: "lawn",
    });
    expect(open.items.find((item) => item.key === `photo:${photoId}`)).toMatchObject({
      isShowable: true,
      rowKey: `room:${gardenRow}`,
    });
    expect(open.thumbnails).toEqual({ [`photo:${photoId}`]: expect.any(String) });

    const preview = await decide(id, rowDecisions);
    expect(preview.blockers).toEqual([]);
    const body = { planHash: preview.planHash, seen: preview.seen };
    const summary = (await calls.merge("ht", id, body).expect(200)).body.data;
    expect(summary).toMatchObject({
      roomsCreated: 1,
      roomsUpdated: 1,
      venuesCreated: 1,
      venuesUpdated: 0,
      photosAdopted: 1,
      photosShown: 1,
    });

    const deluxe = await suite.prisma.hotelRoomCategory.findUniqueOrThrow({
      where: { id: roomId },
    });
    expect(deluxe).toMatchObject({
      name: "E2E Deluxe Room",
      roomCount: 10,
      viewLabel: "Garden view",
    });
    const garden = await suite.prisma.hotelRoomCategory.findFirstOrThrow({
      where: { hotelId, name: "E2E Garden Suite", deletedAt: null },
    });
    const lawn = await suite.prisma.hotelVenue.findFirstOrThrow({
      where: { hotelId, name: "E2E Sunset Lawn", deletedAt: null },
    });
    expect(lawn).toMatchObject({
      venueType: "lawn",
      isIndoor: false,
      capacityBanquet: 300,
      capacityReception: 500,
      capacityNotes: "200 to 300 seated",
    });
    const photo = await suite.prisma.hotelInfoRequestFile.findUniqueOrThrow({
      where: { id: photoId },
    });
    expect(photo.adoptedAt).not.toBeNull();
    const asset = await suite.prisma.mediaAsset.findUniqueOrThrow({
      where: { id: photo.mediaId ?? "" },
    });
    expect(asset).toMatchObject({
      ownerType: "hotel",
      ownerId: hotelId,
      purpose: "room",
      subjectType: "room",
      subjectId: garden.id,
      visibility: "client",
      rightsStatus: "licensed",
    });
    const logged = await suite.prisma.hotelInfoRequestChange.findMany({
      where: { requestId: id, entityType: { in: ["room", "venue", "photo"] } },
      select: { entityType: true, entityId: true, decision: true },
    });
    expect(logged).toEqual(
      expect.arrayContaining([
        { entityType: "room", entityId: roomId, decision: "take" },
        { entityType: "room", entityId: garden.id, decision: "create" },
        { entityType: "venue", entityId: lawn.id, decision: "create" },
        { entityType: "photo", entityId: asset.id, decision: "adopt" },
      ]),
    );

    await retireAndPlace({ hotelId, roomId, venueId, lawnId: lawn.id, mediaId: asset.id });
  });

  /** Retire refused while a live card prices the row; a photo's row set, and refused for another's. */
  async function retireAndPlace(ids: {
    hotelId: string;
    roomId: string;
    venueId: string;
    lawnId: string;
    mediaId: string;
  }): Promise<void> {
    const routes = rowCalls(() => suite);
    const card = await suite.prisma.hotelRateCard.create({
      data: { hotelId: ids.hotelId, name: "E2E Season Card", status: "verified" },
    });
    await suite.prisma.hotelRateItem.create({
      data: {
        rateCardId: card.id,
        roomCategoryId: ids.roomId,
        itemType: "room_rate",
        amount: 1,
        unit: "per_night",
      },
    });
    const priced = await routes.retire(ids.hotelId, "rooms", ids.roomId).expect(409);
    expect(priced.body.error.details).toEqual([
      { path: "rateItems", message: "1 live rate items price it" },
    ]);
    await suite.prisma.hotelRateCard.update({
      where: { id: card.id },
      data: { status: "retired" },
    });
    await routes.retire(ids.hotelId, "rooms", ids.roomId).expect(200);
    const retired = await routes.retire(ids.hotelId, "venues", ids.venueId).expect(200);
    expect(retired.body.data).toEqual({ id: ids.venueId, kind: "venue" });
    await routes.retire(ids.hotelId, "venues", ids.venueId).expect(404);

    const placed = await routes
      .subject(ids.hotelId, ids.mediaId, {
        purpose: "venue",
        subjectType: "venue",
        subjectId: ids.lawnId,
      })
      .expect(200);
    expect(placed.body.data).toMatchObject({ purpose: "venue", subjectId: ids.lawnId });
    await routes
      .subject(ids.hotelId, ids.mediaId, {
        purpose: "venue",
        subjectType: "venue",
        subjectId: ids.venueId,
      })
      .expect(404);
    await routes
      .subject(ids.hotelId, ids.mediaId, {
        purpose: "dining",
        subjectType: "venue",
        subjectId: ids.lawnId,
      })
      .expect(400);
  }

  it("names a room staff changed since the preview, and writes nothing", async () => {
    const staleRow = randomUUID();
    const { id, roomId } = await claimedWithRows("rows-stale", async (token) => {
      const rooms = {
        rows: [{ rowId: staleRow, name: "E2E Deluxe Room", roomCount: 12, ...ROOM }],
      };
      await form.save(token, "rooms", firstSave(rooms)).expect(200);
    });
    const preview = await decide(id);
    expect(preview.blockers).toEqual([]);
    await suite.prisma.hotelRoomCategory.update({ where: { id: roomId }, data: { roomCount: 7 } });

    const stale = await calls
      .merge("ht", id, { planHash: preview.planHash, seen: preview.seen })
      .expect(409);
    expect(stale.body.error.details).toEqual([
      { path: `rooms.${roomId}`, message: "This room changed" },
    ]);
    const room = await suite.prisma.hotelRoomCategory.findUniqueOrThrow({ where: { id: roomId } });
    expect(room.roomCount).toBe(7);
  });
});
