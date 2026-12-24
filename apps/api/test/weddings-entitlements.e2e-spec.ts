import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Prisma } from "../src/generated/prisma/client.js";
import { PrincipalService } from "../src/policy/principal.service.js";
import { weddingFilesOn } from "./wedding-files-suite.js";
import { startWeddings, WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

const DAY_MS = 86_400_000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);

const NO_HOLD = { statusBeforeHold: null, onHoldReason: null };
/** Where a wedding can stand for its family (matrix §3, lines 99 to 102). */
const STATES = {
  underWay: { ...NO_HOLD, status: "planning" },
  onHold: { status: "on_hold", statusBeforeHold: "planning", onHoldReason: "Asked for time" },
  finished: { ...NO_HOLD, status: "closed", clientAccessUntil: inDays(1) },
  over: { ...NO_HOLD, status: "closed", clientAccessUntil: inDays(-1) },
} as const satisfies Record<string, Prisma.WeddingProjectUncheckedUpdateInput>;

/**
 * What each state of a wedding opens for its family, asked of an address behind each column of §3 (AC-32.1): the
 * rules' own test says what each state gives, and this one that every module keeps to it.
 */
describe("What a wedding opens for its family (e2e)", () => {
  let suite: WeddingsSuite;
  let family: Login;
  let place: { projectId: string; hotelId: string; otherHotelId: string; enquiryId: string };

  beforeAll(async () => {
    suite = await startWeddings("E2E-WedReach");
    const { prisma, call, accountId } = suite;
    const idOf = async (slug: string) =>
      (await prisma.hotel.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id;
    const [hotelId, otherHotelId] = [
      await idOf("lake-pavilion-udaipur"),
      await idOf("rose-fort-jaipur"),
    ];
    const enquiryId = await suite.enquiry(accountId, "lake-pavilion-udaipur");
    const link = { savedHotelIds: [], enquiryIds: [enquiryId], serviceAgreementIds: [] };
    const body = await suite.minimal("Reach", { link, primaryHotelId: hotelId });
    const { projectId } = (await call("local:admin", "post", WEDDINGS, body)).body.data;
    place = { projectId, hotelId, otherHotelId, enquiryId };
    family = await suite.family("reach", projectId);
  });
  afterAll(async () => suite.close());

  /** The status each address answers the family with, once their only wedding stands here. */
  async function reach(state: keyof typeof STATES): Promise<Record<string, number>> {
    const { projectId, hotelId, otherHotelId, enquiryId } = place;
    await suite.prisma.weddingProject.update({ where: { id: projectId }, data: STATES[state] });
    // What moves a wedding forgets what was worked out for its family; this moves it underneath.
    suite.app.get(PrincipalService).invalidateEntitlements(family.userId);
    const { subject } = family;
    const get = (path: string) => suite.call(subject, "get", path);
    const post = (path: string, body: object) => suite.call(subject, "post", path, body);
    const ask = (requestType: string) =>
      post("/client-requests", { projectId, requestType, description: "Is there parking?" });
    const wedding = `/projects/weddings/${projectId}`;
    const enquiry = `/consultancy/enquiries/${enquiryId}`;
    const note = { notesClient: "A lawn, please" };
    const answers = {
      "read its hotel": await get(`/hotels/${hotelId}`),
      "read another hotel": await get(`/hotels/${otherHotelId}`),
      "read the hotels they saved": await get("/hotels/saved"),
      "save its hotel": await post(`/hotels/${hotelId}/save`, {}),
      "read an enquiry": await get(enquiry),
      "change an enquiry": await suite.call(subject, "patch", enquiry, note),
      "read the wedding": await get(wedding),
      "send a file": await weddingFilesOn(suite).tryTheirAdd(subject, projectId),
      "read the budget": await get(`${wedding}/budget`),
      "ask a question": await ask("question"),
      "ask for help": await ask("support"),
      "start a chat": await post("/chat/conversations", {
        subject: "The lawn",
        body: "Is it lit?",
      }),
    };
    return Object.fromEntries(Object.entries(answers).map(([what, res]) => [what, res.status]));
  }

  it("opens the addresses of each state, and no other", async () => {
    const [underWay, onHold, finished, over] = [
      await reach("underWay"),
      await reach("onHold"),
      await reach("finished"),
      await reach("over"),
    ];
    const seen = Object.keys(underWay).map((what) => [
      what,
      [underWay[what], onHold[what], finished[what], over[what]],
    ]);
    expect(Object.fromEntries(seen)).toEqual({
      "read its hotel": [200, 200, 200, 404],
      "read another hotel": [404, 404, 404, 404],
      "read the hotels they saved": [200, 200, 200, 404],
      "save its hotel": [201, 404, 404, 404],
      "read an enquiry": [200, 200, 200, 404],
      "change an enquiry": [200, 409, 409, 404],
      "read the wedding": [200, 200, 200, 404],
      "send a file": [201, 409, 409, 404],
      "read the budget": [200, 200, 200, 404],
      "ask a question": [201, 201, 409, 404],
      "ask for help": [201, 201, 201, 404],
      // The way to AMPM stays open whatever becomes of the wedding (D-307).
      "start a chat": [201, 201, 201, 201],
    });
  });
});
