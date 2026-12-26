import {
  indiaDay,
  type ClosingItem,
  type ClosingKey,
  type ClosingList,
  type LostItem,
} from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

export const PM = "local:pm";
export const SA = "local:admin";
export const FA = "local:fa";
export const TODAY = indiaDay(new Date());
const PAGE = "/closing-list";

/** What a suite about closing weddings does to one, on its own day suite. */
export interface ClosingSuite {
  readonly day: WeddingDaySuite;
  /** Hospitality and a family of one, on every wedding `over` makes. */
  readonly hanna: Login;
  readonly family: Login;
  /** A wedding whose functions are over and that is being closed, with nothing on it to settle but the ticks. */
  over(name: string): Promise<string>;
  list(subject: string, projectId: string): Promise<ClosingList>;
  /** Something is found at a wedding; and all of it goes elsewhere. */
  find(projectId: string, what: string): Promise<void>;
  clearFound(projectId: string): Promise<void>;
  item(projectId: string, key: ClosingKey, subject?: string): Promise<ClosingItem>;
  /** Ticks an item as it stands now, or takes the tick back. */
  tick(
    subject: string,
    projectId: string,
    key: ClosingKey,
    isTicked?: boolean,
  ): Promise<request.Response>;
  /** Asks, answers or takes back leave to close without an item, as it stands now. */
  leave(
    subject: string,
    projectId: string,
    key: ClosingKey,
    step: "ask" | "allow" | "refuse" | "back",
  ): Promise<request.Response>;
  /** Prepares the final account as Finance and approves it as a Super Admin. */
  approveAccount(projectId: string): Promise<void>;
  /** Ticks everything that is still to tick, less what is left out. */
  settle(projectId: string, but?: readonly ClosingKey[]): Promise<void>;
  move(subject: string, projectId: string, verb: string, body?: object): Promise<request.Response>;
  /** The notices of one kind somebody has had in the app about a wedding. */
  told(templateKey: string, subject: string, projectId: string): Promise<number>;
}

/**
 * Starts the day suite (`startWeddingDay`) with what the suites of the closing list share.
 *
 * @example
 * let closing: ClosingSuite;
 * beforeAll(async () => (closing = await startClosing("E2E-Closing")));
 */
export async function startClosing(tag: string): Promise<ClosingSuite> {
  const day = await startWeddingDay(tag);
  const { suite, on } = day;
  const hanna = await suite.staff("hl", "hospitality");
  const list = async (subject: string, projectId: string): Promise<ClosingList> => {
    const res = await on(subject, "get", projectId, PAGE);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const item = async (projectId: string, key: ClosingKey, subject = SA) => {
    const found = (await list(subject, projectId)).items.find((one) => one.key === key);
    if (!found) throw new Error(`${key} is not on the list`);
    return found;
  };
  const tick: ClosingSuite["tick"] = async (subject, projectId, key, isTicked = true) => {
    const { version } = await item(projectId, key);
    return on(subject, "put", projectId, `${PAGE}/${key}`, { isTicked, version });
  };
  const family = await suite.family("fam");

  return {
    ...{ day, hanna, family, list, item, tick },
    over: async (name) => {
      const projectId = await day.guestWedding(name, hanna);
      const seat = { projectRole: "client_representative", status: "active" } as const;
      await suite.prisma.projectMember.create({
        data: { projectId, userId: family.userId, ...seat },
      });
      const data = { status: "closure" } as const;
      await suite.prisma.weddingProject.update({ where: { id: projectId }, data });
      return projectId;
    },
    find: async (projectId, what) => {
      const thing = { what, place: "The lobby", functionId: null, foundOn: TODAY, keptAt: null };
      const res = await on(hanna.subject, "post", projectId, "/lost-property", thing);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
    },
    clearFound: async (projectId) => {
      const { items } = (await on(PM, "get", projectId, "/lost-property")).body.data;
      for (const { id, version, status } of items as LostItem[]) {
        if (status !== "logged") continue;
        const body = { status: "disposed", outcome: "Given to the hotel", version };
        const path = `/lost-property/${id}/status`;
        const res = await on(hanna.subject, "put", projectId, path, body);
        expect(res.status, JSON.stringify(res.body)).toBe(200);
      }
    },
    leave: async (subject, projectId, key, step) => {
      const { version } = await item(projectId, key);
      const path = `${PAGE}/${key}/exception`;
      if (step === "back") return on(subject, "delete", projectId, path);
      if (step === "ask") {
        const why = { reason: "Nobody has claimed it", cover: "The hotel keeps it for a year" };
        return on(subject, "post", projectId, path, { ...why, version });
      }
      const answer = { isAllowed: step === "allow", answer: "That will do", version };
      return on(subject, "post", projectId, `${path}/answer`, answer);
    },
    approveAccount: async (projectId) => {
      const path = "/final-account/status";
      for (const [subject, status, version] of [
        [FA, "reconciled", 0],
        [SA, "approved", 1],
      ] as const) {
        const res = await on(subject, "put", projectId, path, { status, version });
        expect(res.status, JSON.stringify(res.body)).toBe(200);
      }
    },
    settle: async (projectId, but = []) => {
      const { items } = await list(SA, projectId);
      for (const { key, isTicked } of items) {
        if (isTicked || but.includes(key)) continue;
        const res = await tick(PM, projectId, key);
        expect(res.status, JSON.stringify(res.body)).toBe(200);
      }
    },
    move: (subject, projectId, verb, body = {}) => on(subject, "post", projectId, `/${verb}`, body),
    told: async (templateKey, subject, projectId) => {
      const recipientId = await suite.userId(subject);
      const about = { recipientId, entityId: projectId, channel: "in_app" as const };
      const rows = await suite.prisma.notification.findMany({
        where: about,
        select: { templateKey: true },
      });
      return rows.filter((row) => row.templateKey === templateKey).length;
    },
  };
}
