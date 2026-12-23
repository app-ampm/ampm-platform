import type { TaskDetail, WeddingChange } from "@ampm/core";
import { expect } from "vitest";

import { PM, SA } from "./budget-suite.js";
import { startPayments, type PaymentsSuite } from "./payments-suite.js";
import { WEDDINGS, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];

const LIMITS = "/admin/configurations/weddings.large_changes";

/** The payments suite, with contracts and a budget under it, and a wedding's large changes on top. */
export interface ChangesSuite {
  readonly payments: PaymentsSuite;
  readonly contracts: PaymentsSuite["contracts"];
  readonly budget: PaymentsSuite["contracts"]["budget"];
  readonly suite: PaymentsSuite["suite"];
  /** Sets the limits; the baseline comes back when the suite closes. */
  limits(value: object): Promise<void>;
  /** The changes of a wedding somebody has still to look at, the latest first. */
  changes(subject: string, projectId: string): Promise<WeddingChange[]>;
  /** Edits a wedding, or something on it, as its Project Manager unless told otherwise. */
  edit(projectId: string, body: object, path?: string, subject?: string): ReturnType<Call>;
  /** Gives somebody a task on the wedding. */
  work(projectId: string, title: string, ownerUserId: string, extra?: object): Promise<TaskDetail>;
  /** One look at a change as its task, by who has it. */
  look(projectId: string, change: WeddingChange, userId: string): Promise<TaskDetail>;
  move(subject: string, taskId: string, status: string): ReturnType<Call>;
  readonly pmId: string;
  close(): Promise<void>;
}

/**
 * Starts the payments suite (`startPayments`) with what the large-change suites share (D-327).
 *
 * @example
 * let changes: ChangesSuite;
 * beforeAll(async () => (changes = await startChanges("E2E-Changes")));
 */
export async function startChanges(tag: string): Promise<ChangesSuite> {
  const payments = await startPayments(tag);
  const { contracts, suite } = payments;
  const { call } = suite;
  const ok = async (sent: ReturnType<Call>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const limits: ChangesSuite["limits"] = async (value) => {
    const usual = { linePercent: 10, totalPercent: 5, seniorPercent: 15, reviewDays: 3 };
    await ok(call(SA, "put", LIMITS, { value: { ...usual, ...value } }));
  };

  return {
    payments,
    contracts,
    budget: contracts.budget,
    suite,
    limits,
    changes: async (subject, projectId) =>
      (await ok(call(subject, "get", `${WEDDINGS}/${projectId}/changes`))).items,
    edit: (projectId, body, path = "", subject = PM) =>
      call(subject, "patch", `${WEDDINGS}/${projectId}${path}`, body),
    work: (projectId, title, ownerUserId, extra) =>
      ok(call(SA, "post", "/tasks", { projectId, title, ownerUserId, ...extra })),
    look: async (_projectId, change, userId) => {
      const taskId = change.reviews.find(({ person }) => person.id === userId)?.taskId;
      if (!taskId) throw new Error("nobody asked them to look at it");
      return ok(call(SA, "get", `/tasks/${taskId}`));
    },
    move: (subject, taskId, status) => call(subject, "post", `/tasks/${taskId}/status`, { status }),
    pmId: await suite.userId(PM),
    close: async () => {
      await limits({});
      await suite.close();
    },
  };
}
