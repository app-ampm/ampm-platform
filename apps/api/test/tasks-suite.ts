import { indiaDate, type TaskDetail, type TaskList, type TaskOverview } from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { startFunctions, type FunctionsSuite } from "./functions-suite.js";
import type { WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];

/** The seeded Super Admin, and the project manager who leads every wedding of the suite. */
export const SA = "local:admin";
export const PM = "local:pm";

/** A day on India's calendar, so many days from today: "2026-12-30". */
export const dayIn = (days: number): string =>
  indiaDate(new Date(), days).toISOString().slice(0, 10);

/** The functions suite with tasks on its weddings, and what the suites do to them. */
export interface TasksSuite {
  readonly functions: FunctionsSuite;
  readonly suite: WeddingsSuite;
  /** One request to the tasks, `path` being what follows `/tasks`. */
  at(subject: string, method: Parameters<Call>[1], path?: string, body?: object): ReturnType<Call>;
  /** Gives one out, as the Super Admin and to the project manager unless told otherwise. */
  give(extra?: object, subject?: string): Promise<TaskDetail>;
  read(subject: string, id: string): Promise<TaskDetail>;
  move(subject: string, id: string, status: string, blockedReason?: string): ReturnType<Call>;
  /** The titles a list answers, in its order, `query` being what follows the question mark. */
  titles(subject: string, query: string): Promise<string[]>;
  overview(subject: string, query?: string): Promise<TaskOverview>;
  /** Sends a file's bytes to a task. */
  upload(subject: string, id: string, title: string, bytes: Buffer): Promise<request.Response>;
  /** The kinds of notice one person has had in the app about a task, oldest first. */
  heard(userId: string, taskId: string): Promise<string[]>;
}

/**
 * Starts the functions suite with what the tasks suites share (slice 2c).
 *
 * @example
 * let tasks: TasksSuite;
 * beforeAll(async () => (tasks = await startTasks("E2E-Tasks")));
 */
export async function startTasks(tag: string): Promise<TasksSuite> {
  const functions = await startFunctions(tag);
  const { suite } = functions;
  const pm = await suite.userId(PM);
  const at: TasksSuite["at"] = (subject, method, path = "", body) =>
    suite.call(subject, method, `/tasks${path}`, body);
  const ok = async (sent: ReturnType<Call>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };

  return {
    functions,
    suite,
    at,
    give: (extra = {}, subject = SA) =>
      ok(at(subject, "post", "", { title: "Confirm the cars", ownerUserId: pm, ...extra })),
    read: (subject, id) => ok(at(subject, "get", `/${id}`)),
    move: (subject, id, status, blockedReason) =>
      at(subject, "post", `/${id}/status`, { status, ...(blockedReason ? { blockedReason } : {}) }),
    titles: async (subject, query) => {
      const { items } = (await ok(at(subject, "get", `?${query}`))) as TaskList;
      return items.map(({ title }) => title);
    },
    overview: (subject, query = "") => ok(at(subject, "get", `/overview?${query}`)),
    upload: async (subject, id, title, bytes) => {
      const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
      return request(suite.app.getHttpServer())
        .post(`/tasks/${id}/files?title=${encodeURIComponent(title)}`)
        .set("authorization", `Bearer ${await adapter.mint(subject)}`)
        .set("content-type", "application/octet-stream")
        .send(bytes);
    },
    heard: async (recipientId, entityId) => {
      const rows = await suite.prisma.notification.findMany({
        where: { recipientId, channel: "in_app", entityType: "task", entityId },
        orderBy: { id: "asc" },
        select: { templateKey: true },
      });
      return rows.map(({ templateKey }) => templateKey);
    },
  };
}
