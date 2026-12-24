import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { PM, startRequests, type RequestsSuite } from "./requests-suite.js";
import type { Login } from "./weddings-suite.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** What a family asks of AMPM, writes back and takes back (CP-36, CP-37; Flow 6, slice 2d). */
describe("A family's requests (e2e)", () => {
  let requests: RequestsSuite;
  let wedding: string;
  let other: string;
  /** The two who sign in for the wedding, and one of another family. */
  let kiara: Login;
  let dev: Login;
  let stranger: Login;

  beforeAll(async () => {
    requests = await startRequests("E2E-Requests");
    const { functions, suite } = requests;
    wedding = await functions.wedding("Kapoor");
    other = await functions.wedding("Shah");
    kiara = await suite.family("kiara", wedding);
    dev = await suite.family("dev", wedding);
    stranger = await suite.family("stranger", other);
  });
  afterAll(async () => requests.suite.close());

  /** Another wedding of Kiara's, for a test that counts or orders what is on it. */
  async function ofHerOwn(name: string) {
    const id = await requests.functions.wedding(name);
    const who = await requests.suite.family(name.toLowerCase(), id);
    return { id, who };
  }

  describe("asking", () => {
    it("AC-10.1: keeps the words, the kind and what it is about, and numbers it on its wedding", async () => {
      const sangeet = await requests.functions.add(wedding);
      const asked = await requests.ask(kiara, wedding, {
        requestType: "change_request",
        functionId: sangeet.id,
        description: "Hi Ritu, can the sangeet start at 8? Mum lands at six.",
      });
      expect(asked).toMatchObject({
        number: 1,
        status: "submitted",
        requestType: "change_request",
        title: "Can the sangeet start at 8?",
        description: "Hi Ritu, can the sangeet start at 8? Mum lands at six.",
        topic: null,
        function: { id: sangeet.id, name: "Sangeet", typeKey: "sangeet" },
        wedding: { id: wedding },
        askedBy: { id: kiara.userId },
        takenBy: null,
        outcome: null,
        canReply: true,
        canWithdraw: true,
      });
      expect((await requests.ask(dev, wedding)).number).toBe(2);
      expect((await requests.ask(stranger, other)).number, "the other wedding's first").toBe(1);
      const [made] = await auditsOf(requests.suite, asked.id);
      expect(made).toMatchObject({ action: "create", projectId: wedding });
    });

    it("gives each its own number when several are asked at once", async () => {
      const { id, who } = await ofHerOwn("AtOnce");
      const made = await Promise.all([1, 2, 3, 4].map(() => requests.ask(who, id)));
      expect(made.map(({ number }) => number).sort()).toEqual([1, 2, 3, 4]);
    });

    it("refuses a function of another wedding, on its field", async () => {
      const theirs = await requests.functions.add(other);
      const body = { projectId: wedding, requestType: "question", description: "When is it?" };
      const refused = await requests.at(kiara.subject, "post", "", {
        ...body,
        functionId: theirs.id,
      });
      expect(faultsOf(refused)).toHaveProperty("functionId");
    });

    it("goes on while the wedding is on hold; once it is over, only for help, and then not at all", async () => {
      const { id, who } = await ofHerOwn("Paused");
      const set = (data: object) =>
        requests.suite.prisma.weddingProject.update({ where: { id }, data });
      await set({ status: "on_hold", statusBeforeHold: "setup", onHoldReason: "Asked for time" });
      expect((await requests.ask(who, id, { requestType: "change_request" })).number).toBe(1);
      const over = { status: "closed", statusBeforeHold: null, onHoldReason: null };
      await set({ ...over, clientAccessUntil: new Date(Date.now() + DAY_MS) });
      const body = { projectId: id, requestType: "question", description: "Where is the album?" };
      const refused = await requests.at(who.subject, "post", "", body);
      expect(refused.status).toBe(409);
      expect(refused.body.error.message).toContain("only ask AMPM for help");
      expect((await requests.ask(who, id, { requestType: "support" })).number).toBe(2);
      await set({ clientAccessUntil: new Date(Date.now() - DAY_MS) });
      const late = await requests.at(who.subject, "post", "", { ...body, requestType: "support" });
      expect(late.status).toBe(404);
      expect((await requests.at(who.subject, "get")).body.data?.items ?? []).toEqual([]);
    });
  });

  it("lists what waits for them first, and what is settled apart, the latest first", async () => {
    const { id, who } = await ofHerOwn("Listed");
    const ask = async (description: string) => (await requests.ask(who, id, { description })).id;
    const [checked, asksBack, answered, back] = [
      await ask("Being checked"),
      await ask("Asks us back"),
      await ask("Answered"),
      await ask("Taken back"),
    ];
    await ask("Just sent");
    await requests.take(PM, checked);
    await requests.settle(asksBack, "clarification_requested", "How many?");
    await requests.settle(answered, "answered");
    await requests.at(who.subject, "post", `/${back}/withdraw`);
    const titles = async (query: string) =>
      (await requests.list(who, query)).map(({ title }) => title);
    expect(await titles("")).toEqual(["Asks us back", "Being checked", "Just sent"]);
    expect(await titles("state=settled")).toEqual(["Taken back", "Answered"]);
    expect(await titles(`projectId=${wedding}`)).toEqual([]);
    expect(await requests.counts(who)).toEqual({ open: 3, needReply: 1 });
    const seen: string[] = [];
    let cursor = "";
    do {
      const query = `?limit=1${cursor ? `&cursor=${cursor}` : ""}`;
      const { data } = (await requests.at(who.subject, "get", query)).body;
      seen.push(data.items[0].title);
      cursor = data.nextCursor ?? "";
    } while (cursor && seen.length < 9);
    expect(seen).toEqual(await titles(""));
  });

  describe("the thread", () => {
    it("takes words from either of the family, and brings one that waited back to be checked", async () => {
      const { id } = await requests.ask(kiara, wedding);
      expect((await requests.reply(dev, id, "And a coach")).status).toBe(201);
      expect((await requests.read(kiara, id)).status, "nobody has it yet").toBe("submitted");
      await requests.settle(id, "clarification_requested", "Which day?");
      expect((await requests.read(dev, id)).status).toBe("clarification_requested");
      const line = await requests.reply(dev, id, "  Both days ");
      expect(line.body.data).toMatchObject({
        body: "Both days",
        author: { id: dev.userId, side: "client" },
      });
      expect((await requests.read(kiara, id)).status).toBe("under_review");
      const said = ["client: And a coach", "ampm: Which day?", "client: Both days"];
      expect(await requests.thread(kiara.subject, id)).toEqual(said);
      expect(await requests.thread(PM, id)).toEqual(said);
    });

    it("opens one again that was answered, and forgets the answer it had", async () => {
      const { id } = await requests.ask(kiara, wedding);
      await requests.settle(id, "answered", "Yes, for eighty");
      expect(await requests.read(kiara, id)).toMatchObject({
        status: "answered",
        outcome: "answered",
        canReply: true,
      });
      await requests.reply(kiara, id, "Is it covered?");
      const read = await requests.read(kiara, id);
      expect(read).toMatchObject({ status: "under_review", outcome: null });
      const events = await auditsOf(requests.suite, id);
      expect(events.at(-1)).toMatchObject({
        beforeJson: { status: "answered" },
        afterJson: { status: "under_review" },
      });
    });

    it("is closed to new words once the request is finished", async () => {
      const { id } = await requests.ask(kiara, wedding, { requestType: "change_request" });
      await requests.settle(id, "rejected", "The hall closes at eleven");
      expect(await requests.read(kiara, id)).toMatchObject({ canReply: false, canWithdraw: false });
      const refused = await requests.reply(kiara, id, "Please?");
      expect(refused.status).toBe(409);
      expect(await requests.thread(kiara.subject, id)).toEqual(["ampm: The hall closes at eleven"]);
    });
  });

  describe("taking one back", () => {
    it("is for whoever asked, once", async () => {
      const { id } = await requests.ask(kiara, wedding);
      expect((await requests.read(dev, id)).canWithdraw).toBe(false);
      const path = `/${id}/withdraw`;
      expect((await requests.at(dev.subject, "post", path)).status).toBe(403);
      const taken = await requests.at(kiara.subject, "post", path);
      expect(taken.body.data).toMatchObject({ status: "withdrawn", canReply: false });
      const again = await requests.at(kiara.subject, "post", path);
      expect(again.status).toBe(409);
      expect(again.body.error.message).toContain("taken back already");
    });

    it("works for a change AMPM said yes to, until it is done", async () => {
      const change = { requestType: "change_request" };
      const [agreed, done] = [
        await requests.ask(kiara, wedding, change),
        await requests.ask(kiara, wedding, change),
      ];
      await requests.settle(agreed.id, "accepted");
      const taken = await requests.at(kiara.subject, "post", `/${agreed.id}/withdraw`);
      expect(taken.body.data).toMatchObject({ status: "withdrawn", outcome: null });
      await requests.settle(done.id, "accepted");
      await requests.settle(done.id, "implemented");
      expect((await requests.at(kiara.subject, "post", `/${done.id}/withdraw`)).status).toBe(409);
    });
  });

  it("are nobody else's: another family, the team by this door, and a demo find nothing", async () => {
    const { id } = await requests.ask(kiara, wedding);
    for (const who of [stranger.subject, PM, "local:prospect"]) {
      for (const path of [`/${id}`, `/${id}/messages`]) {
        expect((await requests.at(who, "get", path)).status, `${who} ${path}`).toBe(404);
      }
      const reply = { body: "Hello" };
      expect((await requests.at(who, "post", `/${id}/messages`, reply)).status, who).toBe(404);
      expect((await requests.at(who, "post", `/${id}/withdraw`)).status, who).toBe(404);
      const ask = { projectId: wedding, requestType: "question", description: "Hello" };
      expect((await requests.at(who, "post", "", ask)).status, who).toBe(404);
    }
    const theirs = await requests.list(stranger);
    expect(theirs.every((request) => request.wedding.id === other)).toBe(true);
  });

  it("are not there at all while weddings are switched off", async () => {
    await requests.suite.switchTo(false);
    try {
      expect((await requests.at(kiara.subject, "get")).status).toBe(404);
    } finally {
      await requests.suite.switchTo(true);
    }
  });
});
