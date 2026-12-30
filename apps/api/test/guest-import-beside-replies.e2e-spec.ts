import type { GuestImportFile } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { GuestImportRepository } from "../src/modules/guests/import/guest-import.repository.js";
import { GUESTS as LIST } from "./guests-suite.js";
import { startReplies, type OpenedPage, type RepliesSuite } from "./rsvp-reply-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

const GUESTS = 2_000;
const REPLIES = 50;

/** Something that one side gives and the other waits for. */
class Signal {
  give: () => void = () => undefined;
  readonly given = new Promise<void>((resolve) => (this.give = resolve));
}

/** A family's list comes in while other families answer: neither waits for the other (D-458). */
describe("An import beside the guests' replies (e2e)", () => {
  let on: RepliesSuite;
  let pages: OpenedPage[];
  const tokens = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");

  beforeAll(async () => {
    on = await startReplies("E2E-Import-Beside");
    pages = [];
    for (let at = 0; at < REPLIES; at += 1) {
      if (at % 10 === 0) on.rsvp.forgetTries();
      pages.push(await on.opened());
    }
  }, 60_000);
  afterAll(() => on.rsvp.suite.close());

  const team = () => on.rsvp.rsvp.subject;
  const add = (id: string, plan: object) =>
    on.rsvp.on(team(), "post", on.projectId, `/guest-imports/${id}/add`, plan).then((res) => res);

  /** A file of two thousand, read and ready to be added. */
  async function readFile(): Promise<{ id: string; plan: object }> {
    const rows = Array.from({ length: GUESTS }, (_, at) => `House ${at % 700},Guest ${at} Rao,yes`);
    const res = await request(on.rsvp.suite.app.getHttpServer())
      .post(`${WEDDINGS}/${on.projectId}/guest-imports`)
      .set("authorization", `Bearer ${await tokens.mint(team())}`)
      .set("content-type", "application/octet-stream")
      .send(Buffer.from(["Family,Name,Sangeet", ...rows].join("\n")));
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const { id, columns } = res.body.data as GuestImportFile;
    const matched = columns.flatMap(({ index, suggestion }) =>
      suggestion ? [{ index, ...suggestion }] : [],
    );
    return { id, plan: { columns: matched, side: "groom" } };
  }

  it("takes fifty replies, and shows the list, while two thousand guests are being added", async () => {
    const { id, plan } = await readFile();
    // The import stays at its last step, with everything written and nothing committed, until the replies are in.
    const last = new Signal();
    const here = new Signal();
    const finish = GuestImportRepository.prototype.finish;
    const held = vi
      .spyOn(GuestImportRepository.prototype, "finish")
      .mockImplementation(async function (this: GuestImportRepository, ...given) {
        here.give();
        await last.given;
        return finish.apply(this, given);
      });
    try {
      const added = add(id, plan);
      await here.given;

      on.rsvp.forgetTries();
      const replies = Promise.all(
        pages.map(({ session, household }) => on.send(session, on.replyOf(household))),
      );
      const list = await on.rsvp.suite.call(team(), "get", `${LIST}?projectId=${on.projectId}`);
      expect(list.status, JSON.stringify(list.body)).toBe(200);
      const answered = (await replies).map(({ status }) => status);
      expect(answered).toEqual(pages.map(() => 200));

      last.give();
      expect((await added).body.data).toMatchObject({ guests: GUESTS });
    } finally {
      last.give();
      held.mockRestore();
    }
    const { prisma } = on.rsvp.suite;
    const where = { projectId: on.projectId, deletedAt: null };
    expect(await prisma.guest.count({ where })).toBe(GUESTS + 2 * REPLIES);
    expect(await prisma.rsvpResponse.count({ where })).toBe(REPLIES);
    const events = {
      projectId: on.projectId,
      entityType: "family_group",
      action: "create",
    } as const;
    expect(await prisma.auditEvent.count({ where: events })).toBe(700 + REPLIES);
  }, 60_000);
});
