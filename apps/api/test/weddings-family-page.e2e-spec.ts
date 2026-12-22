import type { ClientWeddingDetail, ConversationView } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startWeddings, WEDDINGS, YEAR, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-WedFamily";
const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
const NOTE = "Ask for last year’s rate";
const CHATS = "/chat/conversations";

/**
 * What a family reads of their own wedding (CP-20, CP-21, D-315), and that a new chat of theirs is about
 * it, so the team working on it reaches the chat (§5.9 line 259).
 */
describe("The family's wedding page and its chats (e2e)", () => {
  let suite: WeddingsSuite;
  let lakeId: string;

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    const where = { slug: "lake-pavilion-udaipur" };
    lakeId = (await suite.prisma.hotel.findUniqueOrThrow({ where, select: { id: true } })).id;
  });
  afterAll(async () => suite.close());

  async function wedding(name: string, extra: object = {}): Promise<string> {
    const body = await suite.minimal(name, { link: NOTHING, ...extra });
    const res = await suite.call("local:admin", "post", WEDDINGS, body);
    expect(res.status).toBe(201);
    return res.body.data.projectId as string;
  }
  const page = (subject: string, id: string) =>
    suite.call(subject, "get", `/projects/weddings/${id}`);

  describe("the page", () => {
    it("has the wedding, its places and its people, and nothing the team keeps", async () => {
      const id = await wedding("Page", { guestEstimate: 220 });
      const on = (path: string, body: object) =>
        suite.call("local:pm", "post", `${WEDDINGS}/${id}/${path}`, body);
      expect((await on("hotels", { hotelId: lakeId, role: "primary", notes: NOTE })).status).toBe(
        201,
      );
      const venue = { name: "Eklingji Temple", address: "Kailashpuri", notes: NOTE };
      const contact = { contactName: "Mr Purohit", contactPhone: "+919800000009" };
      expect((await on("venues", { ...venue, ...contact })).status).toBe(201);
      const { subject } = await suite.family("page", id);

      const res = await page(subject, id);
      expect(res.status).toBe(200);
      const detail = res.body.data as ClientWeddingDetail;
      expect(detail).toMatchObject({
        name: `${TAG} Page`,
        dateFrom: `${YEAR}-11-20`,
        dateTo: `${YEAR}-11-22`,
        primaryHotel: { id: lakeId, name: "The Lake Pavilion" },
        guestEstimate: 220,
        hotels: [{ id: lakeId, destinationName: "Udaipur", role: "primary" }],
        venues: [{ name: "Eklingji Temple", address: "Kailashpuri" }],
      });
      expect(detail.code).toMatch(/^AMPM-\d{4}-\d{3,}$/);
      expect(detail.family.filter(({ isYou }) => isYou)).toHaveLength(1);
      expect(detail.team).toMatchObject([{ isLead: true, works: ["planning"] }]);
      const sent = JSON.stringify(res.body);
      for (const kept of [NOTE, "Purohit", "9800000009", "Wedding Project Manager"]) {
        expect(sent, kept).not.toContain(kept);
      }
    });

    it("is not there for anyone else, nor for them once their time is over", async () => {
      const id = await wedding("Whose");
      const mine = await suite.family("whose", id);
      const other = await suite.family("other", await wedding("Another"));
      expect((await page(mine.subject, id)).status).toBe(200);
      for (const who of [other.subject, "local:pm", "local:admin", "local:prospect"]) {
        expect((await page(who, id)).status, who).toBe(404);
      }
      const over = { status: "closed", clientAccessUntil: new Date("2020-01-01") } as const;
      await suite.prisma.weddingProject.update({ where: { id }, data: over });
      expect((await page(mine.subject, id)).status).toBe(404);
    });
  });

  describe("a new chat", () => {
    const ask = (subject: string, extra: object = {}) =>
      suite.call(subject, "post", CHATS, { subject: "The lawn", body: "Is it lit?", ...extra });
    const about = async (subject: string, extra: object = {}) => {
      const res = await ask(subject, extra);
      expect(res.status).toBe(201);
      return res.body.data as ConversationView;
    };

    it("is about their wedding, so its Project Manager reads and answers it", async () => {
      const id = await wedding("Chat");
      const { subject } = await suite.family("chat", id);
      const chat = await about(subject);
      expect(chat.projectId).toBe(id);
      const thread = `${CHATS}/${chat.id}`;
      expect((await suite.call("local:pm", "get", thread)).status).toBe(200);
      const reply = await suite.call("local:pm", "post", `${thread}/messages`, { body: "It is." });
      expect(reply.status).toBe(201);
      // The seeded designer is on no wedding of this suite's.
      expect((await suite.call("local:cd", "get", thread)).status).toBe(404);
    });

    it("asks which wedding only when there are two, and takes none that isn't theirs", async () => {
      const [first, second] = [await wedding("First"), await wedding("Second")];
      const { subject } = await suite.family("both", first, second);
      const elsewhere = await wedding("Elsewhere");
      expect((await about(subject)).projectId).toBeNull();
      expect((await about(subject, { projectId: second })).projectId).toBe(second);
      expect((await ask(subject, { projectId: elsewhere })).status).toBe(404);

      const enquiryId = await suite.enquiry(suite.accountId, "lake-pavilion-udaipur");
      await suite.prisma.hotelEnquiry.update({
        where: { id: enquiryId },
        data: { projectId: first },
      });
      expect((await about(subject, { hotelEnquiryId: enquiryId })).projectId).toBe(first);
    });

    it("may be begun by the Project Manager, about a wedding they run and no other", async () => {
      const id = await wedding("Written");
      const admin = await suite.userId("local:admin");
      const theirs = await wedding("Admins", { projectLeadUserId: admin });
      const { accountId } = suite;
      const chat = await about("local:pm", { accountId, projectId: id });
      expect(chat).toMatchObject({ projectId: id, status: "waiting_on_client" });
      expect((await ask("local:pm", { accountId, projectId: theirs })).status).toBe(403);
      expect((await ask("local:pm", { accountId })).status).toBe(403);
      const other = { accountId: suite.otherAccountId, projectId: id };
      expect((await ask("local:sm", other)).status).toBe(404);
    });

    it("is about no wedding while they are switched off", async () => {
      const { subject } = await suite.family("off", await wedding("Off"));
      await suite.switchTo(false);
      const res = await suite.call("local:sm", "post", CHATS, {
        accountId: suite.accountId,
        subject: "Hello",
        body: "A word about your plan",
      });
      expect(res.body.data).toMatchObject({ projectId: null });
      expect((await page(subject, suite.accountId)).status).toBe(404);
      await suite.switchTo(true);
    });
  });
});
