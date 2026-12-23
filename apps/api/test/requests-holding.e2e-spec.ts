import type { ClientRequestPeople, StaffClientRequestDetail } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, NOBODY } from "./functions-suite.js";
import { PM, SA, startRequests, type RequestsSuite } from "./requests-suite.js";
import type { Login } from "./weddings-suite.js";

/** Who has a family's request, what it is about, and what the team says about it among itself (slice 2e, D-321). */
describe("Looking after a family's request (e2e)", () => {
  let requests: RequestsSuite;
  let wedding: string;
  let kiara: Login;
  /** Two of the wedding's team, and one of another's. */
  let creative: Login;
  let vendors: Login;
  let elsewhere: Login;

  beforeAll(async () => {
    requests = await startRequests("E2E-ReqHold");
    const { functions, suite } = requests;
    wedding = await functions.wedding("Kapoor");
    kiara = await suite.family("kiara", wedding);
    creative = await suite.staff("creative", "creative", wedding);
    vendors = await suite.staff("vendors", "vendor_coordinator", wedding);
    elsewhere = await suite.staff("elsewhere", "creative", await functions.wedding("Shah"));
  });
  afterAll(async () => requests.suite.close());

  const status = async (sent: ReturnType<RequestsSuite["take"]>) => (await sent).status;
  const give = (subject: string, id: string, userId: string) =>
    requests.team(subject, "post", `/requests/${id}/give`, { userId });
  const peopleFor = async (subject: string, id: string) => {
    const res = await requests.team(subject, "get", `/requests/${id}/people`);
    expect(res.status).toBe(200);
    return (res.body.data as ClientRequestPeople).items;
  };
  const read = async (subject: string, id: string) =>
    (await requests.staffReads(subject, id)).body.data as StaffClientRequestDetail;

  describe("giving one to somebody", () => {
    it("is done by whoever has it, the Project Manager and a Super Admin, and the one given it hears", async () => {
      const { id } = await requests.ask(kiara, wedding);
      expect(await status(give(creative.subject, id, vendors.userId)), "nobody's yet").toBe(403);
      const given = await give(PM, id, creative.userId);
      expect(given.body.data).toMatchObject({
        status: "under_review",
        takenBy: { id: creative.userId },
      });
      expect(await requests.heard(creative.userId, id)).toEqual(["request.given"]);
      expect(await status(give(vendors.subject, id, vendors.userId)), "not theirs").toBe(403);
      expect(await status(give(creative.subject, id, vendors.userId))).toBe(200);
      expect(await status(give(creative.subject, id, creative.userId)), "given away").toBe(403);
      expect(await status(give(SA, id, creative.userId))).toBe(200);
      const again = await give(SA, id, creative.userId);
      expect(again.status).toBe(409);
      expect(again.body.error.message).toContain("has this request already");
      const { beforeJson, afterJson } = (await auditsOf(requests.suite, id)).at(-1) ?? {};
      expect(beforeJson).toMatchObject({ assignedUserId: vendors.userId });
      expect(afterJson).toMatchObject({ assignedUserId: creative.userId });
    });

    it("offers those who could answer it, the wedding's team first, and nobody who only reads", async () => {
      const { id } = await requests.ask(kiara, wedding);
      const offered = await peopleFor(PM, id);
      const team = offered.filter(({ isOnTeam }) => isOnTeam).map((person) => person.id);
      expect(team).toEqual(expect.arrayContaining([creative.userId, vendors.userId]));
      expect(offered.findIndex((person) => !person.isOnTeam)).toBe(team.length);
      const ids = offered.map((person) => person.id);
      expect(ids).toContain(await requests.suite.userId(SA));
      for (const subject of ["local:sm", "local:fa", "local:ht"]) {
        expect(ids, subject).not.toContain(await requests.suite.userId(subject));
      }
      expect(ids).not.toContain(elsewhere.userId);
      for (const who of [elsewhere.userId, NOBODY, kiara.userId]) {
        expect(faultsOf(await give(PM, id, who))).toEqual({
          userId: "Choose somebody who can open this request",
        });
      }
    });

    it("lets the Hotel team give one about a hotel back, without reading who else is on the wedding", async () => {
      const { id } = await requests.ask(kiara, wedding, { topic: "hotel" });
      await requests.take("local:ht", id);
      const offered = await peopleFor("local:ht", id);
      const ids = offered.map((person) => person.id);
      expect(ids).toContain(await requests.suite.userId(PM));
      expect(ids).not.toContain(creative.userId);
      expect(faultsOf(await give("local:ht", id, creative.userId))).toHaveProperty("userId");
      expect(await status(give("local:ht", id, await requests.suite.userId(PM)))).toBe(200);
    });

    it("stops once it is finished", async () => {
      const { id } = await requests.ask(kiara, wedding);
      await requests.at(kiara.subject, "post", `/${id}/withdraw`);
      expect(await status(give(PM, id, creative.userId))).toBe(409);
      expect((await read(PM, id)).can).toEqual({
        canTake: false,
        canGive: false,
        canCorrect: false,
        canWrite: false,
        canCost: false,
        moves: [],
      });
    });
  });

  describe("putting right what it is about", () => {
    const correct = (subject: string, id: string, body: object) =>
      requests.team(subject, "patch", `/requests/${id}`, body);
    const CHANGE = { title: "Eight for the sangeet", requestType: "change_request" };

    it("changes the title, the kind and the function, and keeps the family's words", async () => {
      const sangeet = await requests.functions.add(wedding);
      const { id, description } = await requests.ask(kiara, wedding, { topic: "money" });
      await requests.take(creative.subject, id);
      const after = { ...CHANGE, functionId: sangeet.id };
      expect(await status(correct(vendors.subject, id, after)), "not theirs").toBe(403);
      const done = await correct(creative.subject, id, after);
      expect(done.body.data).toMatchObject({
        ...CHANGE,
        topic: null,
        function: { id: sangeet.id },
        description,
      });
      expect((await auditsOf(requests.suite, id)).at(-1)).toMatchObject({
        beforeJson: { requestType: "question", topic: "money", functionId: null },
        afterJson: { ...CHANGE, functionId: sangeet.id },
      });
      const mine = await requests.read(kiara, id);
      expect(mine).toMatchObject({ title: CHANGE.title, requestType: "change_request" });
    });

    it("refuses a function of another wedding, two things at once, and an answered one", async () => {
      const other = await requests.functions.add(await requests.functions.wedding("Rao"));
      const { id } = await requests.ask(kiara, wedding);
      await requests.take(PM, id);
      expect(faultsOf(await correct(PM, id, { ...CHANGE, functionId: other.id }))).toHaveProperty(
        "functionId",
      );
      const both = { ...CHANGE, functionId: other.id, topic: "money" };
      expect(faultsOf(await correct(PM, id, both))).toHaveProperty("topic");
      await requests.settle(id, "answered");
      expect(await status(correct(PM, id, CHANGE))).toBe(409);
    });

    it("never leaves one with somebody of the Hotel team who could not open it", async () => {
      const { id } = await requests.ask(kiara, wedding, { topic: "hotel" });
      await requests.take("local:ht", id);
      const refused = await correct("local:ht", id, { ...CHANGE, topic: "money" });
      expect(refused.status).toBe(409);
      expect(refused.body.error.message).toContain("Give it to someone on the wedding first");
      expect(await status(correct(PM, id, { ...CHANGE, topic: "hotel" }))).toBe(200);
    });
  });

  describe("writing to the family", () => {
    const write = (subject: string, id: string, body: string) =>
      requests.team(subject, "post", `/requests/${id}/messages`, { body });

    it("adds a line they are told of, and leaves it where it stands", async () => {
      const { id } = await requests.ask(kiara, wedding, { requestType: "change_request" });
      expect(await status(write(PM, id, "On it")), "nobody has it").toBe(409);
      await requests.take(creative.subject, id);
      expect(await status(write(vendors.subject, id, "On it")), "not theirs").toBe(403);
      expect(await status(write(creative.subject, id, "I’m asking the hotel"))).toBe(201);
      expect((await requests.read(kiara, id)).status).toBe("under_review");
      expect(await requests.thread(kiara.subject, id)).toEqual(["ampm: I’m asking the hotel"]);
      expect(await requests.heard(kiara.userId, id)).toEqual(["request.message"]);
      await requests.settle(id, "accepted", "Yes, from eight");
      expect(await status(write(creative.subject, id, "The hotel agreed"))).toBe(201);
      await requests.move(PM, id, "implemented");
      await requests.move(PM, id, "closed");
      expect(await status(write(creative.subject, id, "One more thing"))).toBe(409);
    });
  });

  describe("the team's notes", () => {
    const notes = (subject: string, id: string) =>
      requests.team(subject, "get", `/requests/${id}/notes`);
    const note = (subject: string, id: string, body: string) =>
      requests.team(subject, "post", `/requests/${id}/notes`, { body });

    it("never reach the family: not in the thread, not by a notice, not by a route of theirs", async () => {
      const { id } = await requests.ask(kiara, wedding);
      expect(await status(note(PM, id, "They owe us a deposit"))).toBe(201);
      expect(await requests.thread(kiara.subject, id)).toEqual([]);
      expect(await requests.heard(kiara.userId, id)).toEqual([]);
      expect(JSON.stringify(await requests.read(kiara, id))).not.toContain("deposit");
      expect(await status(notes(kiara.subject, id))).toBe(404);
      expect(await status(note(kiara.subject, id, "Hello?"))).toBe(404);
      const theirs = await requests.at(kiara.subject, "get", `/${id}/notes`);
      expect(theirs.status).toBe(404);
    });

    it("are for all who can read it, Sales among them, and are told to those it concerns", async () => {
      const { id } = await requests.ask(kiara, wedding);
      await requests.take(creative.subject, id);
      expect(await status(note("local:sm", id, "They asked me the same"))).toBe(201);
      expect(await requests.heard(creative.userId, id)).toEqual(["request.note"]);
      await note(creative.subject, id, "I’ll ask the hotel");
      expect((await requests.heard(await requests.suite.userId("local:sm"), id)).at(-1)).toBe(
        "request.note",
      );
      expect(await requests.heard(creative.userId, id), "their own").toHaveLength(1);
      for (const who of [elsewhere.subject, "local:ht"]) {
        expect(await status(notes(who, id)), who).toBe(404);
        expect(await status(note(who, id, "Hello")), who).toBe(404);
      }
      const read = await notes("local:fa", id);
      expect(read.body.data.items.map(({ body }: { body: string }) => body)).toEqual([
        "They asked me the same",
        "I’ll ask the hotel",
      ]);
      expect(await requests.thread(PM, id), "the thread has none of them").toEqual([]);
    });
  });
});
