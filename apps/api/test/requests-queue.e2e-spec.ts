import type {
  StaffClientRequest,
  StaffClientRequestCounts,
  StaffClientRequestDetail,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { PM, SA, startRequests, type RequestsSuite } from "./requests-suite.js";
import type { Login } from "./weddings-suite.js";

/** The families' requests as the team's queue (TW-42), and one written down for a family that called (D-321). */
describe("The team's request queue (e2e)", () => {
  let requests: RequestsSuite;
  let wedding: string;
  let other: string;
  let kiara: Login;
  let shah: Login;
  let creative: Login;

  beforeAll(async () => {
    requests = await startRequests("E2E-ReqQueue");
    const { functions, suite } = requests;
    wedding = await functions.wedding("Kapoor");
    other = await functions.wedding("Shah");
    kiara = await suite.family("kiara", wedding);
    shah = await suite.family("shah", other);
    creative = await suite.staff("creative", "creative", wedding);
  });
  afterAll(async () => requests.suite.close());

  const list = async (subject: string, query: string) => {
    const res = await requests.team(subject, "get", `/requests?${query}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data.items as StaffClientRequest[];
  };
  const idsOf = (rows: readonly StaffClientRequest[]) => rows.map(({ id }) => id);
  const counts = async (subject: string, projectId = wedding) => {
    const res = await requests.team(subject, "get", `/counts?projectId=${projectId}`);
    expect(res.status).toBe(200);
    return res.body.data as StaffClientRequestCounts;
  };

  describe("the list", () => {
    /** One in each place, on a wedding of its own. */
    async function oneOfEach(name: string) {
      const id = await requests.functions.wedding(name);
      const who = await requests.suite.family(name.toLowerCase(), id);
      const seat = await requests.suite.staff(`${name}-seat`, "creative", id);
      const ask = async (extra?: object) => (await requests.ask(who, id, extra)).id;
      const made = {
        first: await ask(),
        checking: await ask(),
        second: await ask({ topic: "hotel" }),
        asked: await ask(),
        toDo: await ask({ requestType: "change_request" }),
        answered: await ask(),
        gone: await ask(),
      };
      await requests.take(seat.subject, made.checking);
      await requests.settle(made.asked, "clarification_requested", "Which day?");
      await requests.settle(made.toDo, "accepted", "Yes");
      await requests.settle(made.answered, "answered");
      await requests.at(who.subject, "post", `/${made.gone}/withdraw`);
      return { id, seat, ...made };
    }

    it("shows what waits on AMPM by default, the new ones first and the longest waiting before the rest", async () => {
      const w = await oneOfEach("Rao");
      const on = `projectId=${w.id}`;
      expect(idsOf(await list(PM, on))).toEqual([w.first, w.second, w.checking]);
      expect(idsOf(await list(PM, `${on}&view=with_family`))).toEqual([w.asked]);
      expect(idsOf(await list(PM, `${on}&view=to_do`))).toEqual([w.toDo]);
      expect(idsOf(await list(PM, `${on}&view=settled`))).toEqual([w.gone, w.answered]);
      expect(idsOf(await list(PM, `${on}&view=yours`))).toEqual([w.asked, w.toDo]);
      expect(idsOf(await list(w.seat.subject, `${on}&view=yours`))).toEqual([w.checking]);
      expect(await counts(PM, w.id)).toEqual({
        new: 2,
        checking: 1,
        withFamily: 1,
        toDo: 1,
        settled: 2,
        yours: 2,
        forYou: 2,
      });
      expect(await counts(w.seat.subject, w.id)).toMatchObject({ yours: 1, forYou: 3 });
      // Sales read them all and answer none; the Hotel team has the ones about a hotel.
      expect(await counts("local:sm", w.id)).toMatchObject({ new: 2, yours: 0, forYou: 0 });
      expect(await counts("local:ht", w.id)).toMatchObject({ new: 1, checking: 0, forYou: 1 });
    });

    it("goes on where the last page ended", async () => {
      const w = await oneOfEach("Iyer");
      const seen: string[] = [];
      let cursor = "";
      do {
        const res = await requests.team(
          PM,
          "get",
          `/requests?projectId=${w.id}&limit=1${cursor === "" ? "" : `&cursor=${cursor}`}`,
        );
        seen.push(...idsOf(res.body.data.items));
        cursor = res.body.data.nextCursor ?? "";
      } while (cursor !== "" && seen.length < 9);
      expect(seen).toEqual([w.first, w.second, w.checking]);
    });

    it("finds one by what it says and by the wedding's name", async () => {
      const { id } = await requests.ask(shah, other, {
        description: "Could the Peacock lawn have lanterns?",
      });
      expect(idsOf(await list(SA, "search=peacock%20lawn"))).toEqual([id]);
      expect(idsOf(await list(SA, "search=E2E-ReqQueue%20shah"))).toContain(id);
      expect(await list(SA, "search=100%25%20nothing")).toEqual([]);
    });

    it("holds nothing of a wedding out of the reader's reach", async () => {
      await requests.ask(shah, other);
      const everyone = await list(creative.subject, "limit=100");
      expect(new Set(everyone.map((row) => row.wedding.id))).not.toContain(other);
      expect(await list(creative.subject, `projectId=${other}`)).toEqual([]);
      expect(await counts(creative.subject, other)).toMatchObject({ new: 0, forYou: 0 });
      const hotels = await list("local:ht", `projectId=${other}`);
      expect(hotels.every(({ topic }) => topic === "hotel")).toBe(true);
      for (const path of ["/requests", "/counts", `/askers?projectId=${wedding}`]) {
        expect((await requests.team(kiara.subject, "get", path)).status, path).toBe(404);
      }
    });
  });

  describe("writing one down", () => {
    const writeDown = (subject: string, extra: object = {}) =>
      requests.team(subject, "post", "/requests", {
        projectId: wedding,
        askedByUserId: kiara.userId,
        requestType: "question",
        description: "Is there a room for the priest?",
        ...extra,
      });

    it("is the family's request, which they read as written by AMPM and by no name", async () => {
      const res = await writeDown(PM);
      expect(res.status).toBe(201);
      const made = res.body.data as StaffClientRequestDetail;
      const pm = await requests.suite.userId(PM);
      expect(made).toMatchObject({
        status: "submitted",
        askedBy: { id: kiara.userId },
        writtenBy: { id: pm },
        isWrittenByAmpm: true,
        isFromChat: false,
        can: { canTake: true, canGive: true },
      });
      const theirs = await requests.read(kiara, made.id);
      expect(theirs).toMatchObject({ isWrittenByAmpm: true, canReply: true, canWithdraw: true });
      expect(theirs).not.toHaveProperty("writtenBy");
      expect(JSON.stringify(theirs)).not.toContain(pm);
      expect(await requests.heard(kiara.userId, made.id)).toEqual(["request.written_down"]);
      expect(await requests.heard(pm, made.id), "they wrote it").toEqual([]);
      expect((await auditsOf(requests.suite, made.id))[0]).toMatchObject({
        action: "create",
        afterJson: { writtenDownFor: kiara.userId },
      });
    });

    it("tells whoever runs the wedding when somebody else wrote it", async () => {
      const { id } = (await writeDown(SA)).body.data;
      expect(await requests.heard(await requests.suite.userId(PM), id)).toEqual(["request.sent"]);
    });

    it("is for the wedding's Project Manager and a Super Admin, for one of its family", async () => {
      // Sales read every request, so they are refused; the others hear nothing of what they can't do.
      for (const [who, refusal] of [
        ["local:sm", 403],
        [creative.subject, 404],
        ["local:ht", 404],
      ] as const) {
        expect((await writeDown(who)).status, who).toBe(refusal);
        const askers = await requests.team(who, "get", `/askers?projectId=${wedding}`);
        expect(askers.status, who).toBe(refusal);
      }
      expect((await writeDown(kiara.subject)).status).toBe(404);
      const askers = await requests.team(PM, "get", `/askers?projectId=${wedding}`);
      expect(askers.body.data.items).toEqual([{ id: kiara.userId, name: expect.any(String) }]);
      expect(faultsOf(await writeDown(PM, { askedByUserId: shah.userId }))).toEqual({
        askedByUserId: "Choose somebody of this wedding’s family",
      });
      const outsider = await requests.suite.staff("outsider", "project_manager", other);
      expect((await writeDown(outsider.subject)).status, "another's wedding").toBe(404);
    });
  });
});
