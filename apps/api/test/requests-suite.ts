import type {
  ClientRequestCounts,
  ClientRequestDetail,
  ClientRequestList,
  ClientRequestMessagePage,
  StaffClientRequestDetail,
} from "@ampm/core";
import { expect } from "vitest";

import { startFunctions, type FunctionsSuite } from "./functions-suite.js";
import type { Login, WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];

/** The seeded Super Admin, and the project manager who leads every wedding of the suite. */
export const SA = "local:admin";
export const PM = "local:pm";

const ADMIN = "/client-requests-admin";
const TEAM = `${ADMIN}/requests`;

/** The functions suite with what a family asks of AMPM, and what the suites do to it. */
export interface RequestsSuite {
  readonly functions: FunctionsSuite;
  readonly suite: WeddingsSuite;
  /** One request to the family's side, `path` being what follows `/client-requests`. */
  at(subject: string, method: Parameters<Call>[1], path?: string, body?: object): ReturnType<Call>;
  /** Asks AMPM something; a question about nothing in particular unless told otherwise. */
  ask(who: Login, projectId: string, extra?: object): Promise<ClientRequestDetail>;
  read(who: Login, id: string): Promise<ClientRequestDetail>;
  list(who: Login, query?: string): Promise<ClientRequestList["items"]>;
  counts(who: Login): Promise<ClientRequestCounts>;
  reply(who: Login, id: string, body: string): ReturnType<Call>;
  /** What each line of the thread says, with the side that wrote it, as this person reads it. */
  thread(subject: string, id: string): Promise<string[]>;
  /** A request as the team reads it. */
  staffReads(subject: string, id: string): ReturnType<Call>;
  /** One request to the team's side, `path` being what follows `/client-requests-admin`. */
  team(subject: string, method: Parameters<Call>[1], path: string, body?: object): ReturnType<Call>;
  take(subject: string, id: string): ReturnType<Call>;
  move(subject: string, id: string, status: string, message?: string): ReturnType<Call>;
  /** Takes it as the project manager, and moves it there with these words. */
  settle(id: string, status: string, message?: string): Promise<StaffClientRequestDetail>;
  /** The kinds of notice one person has had in the app about a record, oldest first. */
  heard(userId: string, entityId: string): Promise<string[]>;
}

/**
 * Starts the functions suite with what the requests suites share (slice 2d).
 *
 * @example
 * let requests: RequestsSuite;
 * beforeAll(async () => (requests = await startRequests("E2E-Requests")));
 */
export async function startRequests(tag: string): Promise<RequestsSuite> {
  const functions = await startFunctions(tag);
  const { suite } = functions;
  const at: RequestsSuite["at"] = (subject, method, path = "", body) =>
    suite.call(subject, method, `/client-requests${path}`, body);
  const ok = async (sent: ReturnType<Call>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const take: RequestsSuite["take"] = (subject, id) =>
    suite.call(subject, "post", `${TEAM}/${id}/take`);
  const move: RequestsSuite["move"] = (subject, id, status, message) =>
    suite.call(subject, "post", `${TEAM}/${id}/status`, {
      status,
      ...(message === undefined ? {} : { message }),
    });

  return {
    functions,
    suite,
    at,
    ask: ({ subject }, projectId, extra = {}) =>
      ok(
        at(subject, "post", "", {
          projectId,
          requestType: "question",
          description: "Is there parking for sixty cars?",
          ...extra,
        }),
      ),
    read: ({ subject }, id) => ok(at(subject, "get", `/${id}`)),
    list: async ({ subject }, query = "") => (await ok(at(subject, "get", `?${query}`))).items,
    counts: ({ subject }) => ok(at(subject, "get", "/counts")),
    reply: ({ subject }, id, body) => at(subject, "post", `/${id}/messages`, { body }),
    thread: async (subject, id) => {
      const path = subject.includes(tag.toLowerCase()) ? `/client-requests/${id}` : `${TEAM}/${id}`;
      const page: ClientRequestMessagePage = await ok(
        suite.call(subject, "get", `${path}/messages`),
      );
      return page.items.map(({ author, body }) => `${author.side}: ${body}`);
    },
    team: (subject, method, path, body) => suite.call(subject, method, `${ADMIN}${path}`, body),
    staffReads: (subject, id) => suite.call(subject, "get", `${TEAM}/${id}`),
    take,
    move,
    settle: async (id, status, message = "Yes, we have that in hand") => {
      const { assignedUserId } = await suite.prisma.clientRequest.findUniqueOrThrow({
        where: { id },
        select: { assignedUserId: true },
      });
      if (assignedUserId === null) await ok(take(PM, id));
      return ok(move(PM, id, status, message));
    },
    heard: async (recipientId, entityId) => {
      const rows = await suite.prisma.notification.findMany({
        where: {
          recipientId,
          channel: "in_app",
          entityId,
          templateKey: { startsWith: "request." },
        },
        orderBy: { id: "asc" },
        select: { templateKey: true },
      });
      return rows.map(({ templateKey }) => templateKey);
    },
  };
}
