import { expect } from "vitest";

import type { FunctionChecks, ReadinessCheck } from "@ampm/core";

import { startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

const FLAGS = "/admin/configurations/feature.flags";
const PM = "local:pm";

/** The guests suite with the wedding day switched on, and what its suites do to a wedding's checks. */
export interface WeddingDaySuite extends GuestsSuite {
  /** Switches the wedding day; `false` leaves weddings and guests on, as AMPM has them before it. */
  weddingDay(on: boolean): Promise<void>;
  /** A new wedding with these logins on its team and one sangeet on it, by their ids. */
  dayWedding(
    name: string,
    ...team: readonly Login[]
  ): Promise<{ readonly projectId: string; readonly functionId: string }>;
  /** Gives every function of the wedding its checks, as its Project Manager. */
  startChecks(projectId: string): Promise<FunctionChecks[]>;
  /** The checks of the wedding's first function. */
  checks(projectId: string): Promise<ReadinessCheck[]>;
  /** A vendor the wedding's family has chosen, unless told where else it stands; its option's id. */
  vendorOn(projectId: string, name: string, status?: "option" | "selected"): Promise<string>;
  /** Marks every one of them done. */
  finishChecks(projectId: string): Promise<void>;
}

/**
 * Starts the guests suite (`startGuests`) with what the suites of the wedding day share.
 *
 * @example
 * let day: WeddingDaySuite;
 * beforeAll(async () => (day = await startWeddingDay("E2E-Readiness")));
 */
export async function startWeddingDay(tag: string): Promise<WeddingDaySuite> {
  const guests = await startGuests(tag);
  const { suite } = guests;
  const weddingDay = async (on: boolean) => {
    const value = { weddings: true, guests: true, ...(on ? { wedding_day: true } : {}) };
    expect((await suite.call("local:admin", "put", FLAGS, { value })).status).toBe(200);
  };
  await weddingDay(true);
  const checks = async (projectId: string) => {
    const res = await guests.on(PM, "get", projectId, "/readiness");
    return (res.body.data.functions[0]?.checks ?? []) as ReadinessCheck[];
  };

  return {
    ...guests,
    weddingDay,
    checks,
    dayWedding: async (name, ...team) => {
      const projectId = await guests.guestWedding(name, ...team);
      const { id: functionId } = await guests.add(projectId, { startTime: "19:30" });
      return { projectId, functionId };
    },
    vendorOn: async (projectId, name, status = "selected") => {
      const { prisma } = suite;
      const category = await prisma.vendorCategory.findFirstOrThrow({ select: { id: true } });
      const vendor = { name: `${tag} ${name}`, primaryCategoryId: category.id, baseCity: "Jaipur" };
      const { id: vendorId } = await prisma.vendor.create({ data: vendor });
      const now = new Date();
      const presenter = await suite.userId(PM);
      const answered =
        status === "selected"
          ? {
              presentedAt: now,
              presentedBy: presenter,
              clientDecision: "selected" as const,
              clientDecisionAt: now,
              clientDecisionBy: presenter,
            }
          : {};
      const data = { projectId, vendorId, categoryId: category.id, status, ...answered };
      const scopeText = "Sound and light for the evening";
      return (await prisma.vendorAssignment.create({ data: { ...data, scopeText } })).id;
    },
    startChecks: async (projectId) => {
      const res = await guests.on(PM, "post", projectId, "/readiness", {});
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return res.body.data.functions as FunctionChecks[];
    },
    finishChecks: async (projectId) => {
      for (const { id, status, version } of await checks(projectId)) {
        if (status === "done") continue;
        const path = `/readiness/checks/${id}/status`;
        const res = await guests.on(PM, "put", projectId, path, { status: "done", version });
        expect(res.status, JSON.stringify(res.body)).toBe(200);
      }
    },
  };
}
