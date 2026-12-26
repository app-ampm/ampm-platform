import { randomUUID } from "node:crypto";

import type { PhoneChange, PhoneChangeAnswer, WeddingReadiness } from "@ampm/core";
import { expect } from "vitest";

import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

export const PM = "local:pm";
export const MINUTE_MS = 60_000;
/** Long before anything here happens: nothing is said to have happened to what wasn't there yet. */
export const LONG_THERE = { createdAt: new Date(Date.now() - 24 * 60 * MINUTE_MS) };
/** So many minutes ago, as a phone writes it down. */
export const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE_MS).toISOString();

type Method = Parameters<WeddingDaySuite["on"]>[1];
/** A change without what every one of them has. */
type Told<Change> = Change extends PhoneChange
  ? Omit<Change, "id" | "projectId" | "happenedAt"> & { id?: string; happenedAt?: string }
  : never;

/**
 * A wedding with one function, and what somebody's phone sends of it (D-413).
 *
 *   const { day, change, outcomes, cue } = await startPhoneChanges("E2E-PhoneChanges");
 */
export async function startPhoneChanges(tag: string) {
  const day = await startWeddingDay(tag);
  const hospitality: Login = await day.suite.staff("Hanna", "hospitality");
  const at = await day.dayWedding("Changes", hospitality);
  await day.startChecks(at.projectId);
  const { prisma } = day.suite;

  const change = (told: Told<PhoneChange>, projectId = at.projectId) =>
    ({ id: randomUUID(), projectId, happenedAt: ago(20), ...told }) as PhoneChange;
  const post = async (subject: string, changes: readonly object[], sentAt = ago(0)) => {
    const madeBy = await day.suite.userId(subject);
    return day.suite.call(subject, "post", "/day-phone/changes", { sentAt, madeBy, changes });
  };
  const send = async (subject: string, ...changes: readonly object[]) => {
    const res = await post(subject, changes);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data.answers as PhoneChangeAnswer[];
  };
  const outcomes = async (subject: string, ...changes: readonly object[]) =>
    (await send(subject, ...changes)).map(({ outcome }) => outcome);
  const written = (id: string) => prisma.phoneChange.findUnique({ where: { id } });
  const does = async (method: Method, path: string, body?: object) => {
    const res = await day.on(PM, method, at.projectId, path, body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  /** A cue of the function that was put in yesterday, as it then stands. */
  const cue = async (title: string) => {
    const rest = { endsAt: null, notes: null, caller: null, vendorOptionId: null };
    const { functionId, projectId } = at;
    await does("post", "/run-of-show/cues", { functionId, title, startsAt: ago(-60), ...rest });
    const { id } = await prisma.runOfShowItem.findFirstOrThrow({
      where: { projectId, cue: title },
    });
    return prisma.runOfShowItem.update({ where: { id }, data: LONG_THERE });
  };
  /** The same of a check. */
  const check = async (title: string) => {
    const path = `/readiness/functions/${at.functionId}/checks`;
    const { functions } = (await does("post", path, { title })) as WeddingReadiness;
    const found = functions[0]?.checks?.find((each) => each.title === title);
    if (!found) throw new Error("no check was added");
    await prisma.checklistItem.update({ where: { id: found.id }, data: LONG_THERE });
    return found;
  };
  const checkNow = (id: string) => prisma.checklistItem.findUniqueOrThrow({ where: { id } });
  return {
    ...{ day, at, hospitality, change, post, send, outcomes },
    ...{ written, does, cue, check, checkNow },
  };
}

export type PhoneChangesSuite = Awaited<ReturnType<typeof startPhoneChanges>>;
