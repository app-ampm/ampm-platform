import { expect } from "vitest";

import type { GuestInvitesInput, GuestSettings, Household, HouseholdCreateInput } from "@ampm/core";

import type { AttendanceStatus } from "../src/generated/prisma/client.js";
import { startFunctions, type FunctionsSuite } from "./functions-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

export const GUESTS = "/guests-admin/guests";
const FLAGS = "/admin/configurations/feature.flags";

type Method = Parameters<FunctionsSuite["at"]>[1];
type Response = ReturnType<FunctionsSuite["at"]>;

/** The functions suite with the guest list switched on, and an RSVP team that is on every wedding made here. */
export interface GuestsSuite extends FunctionsSuite {
  readonly rsvp: Login;
  /** Switches the guest list; `false` leaves weddings on, as AMPM has them before it. */
  guestList(on: boolean): Promise<void>;
  /** A new wedding with these logins on its team, beside the RSVP team. */
  guestWedding(name: string, ...team: readonly Login[]): Promise<string>;
  /** One request on a wedding, `path` being what follows its address. */
  on(subject: string, method: Method, projectId: string, path: string, body?: object): Response;
  /** Puts a household on a wedding, as its RSVP team: one guest named Asha unless told otherwise. */
  household(projectId: string, extra?: Partial<HouseholdCreateInput>): Promise<Household>;
  /** What a guest answered for a function they were asked to. */
  answer(
    projectId: string,
    guestId: string,
    functionId: string,
    status: AttendanceStatus,
  ): Promise<void>;
  /** Lets the family read who comes to its wedding, or stops it (D-377), as the RSVP team unless told otherwise. */
  showFamily(projectId: string, isShownToFamily?: boolean, subject?: string): Promise<void>;
  /** Asks guests to functions and takes them off, as the RSVP team unless told otherwise. */
  invite(projectId: string, body: GuestInvitesInput, subject?: string): Response;
}

/**
 * Starts the functions suite (`startFunctions`) with what the guest suites share.
 *
 * @example
 * let guests: GuestsSuite;
 * beforeAll(async () => (guests = await startGuests("E2E-Guests")));
 */
export async function startGuests(tag: string): Promise<GuestsSuite> {
  const functions = await startFunctions(tag);
  const { suite } = functions;
  const guestList = async (on: boolean) => {
    const value = on ? { weddings: true, guests: true } : { weddings: true };
    expect((await suite.call("local:admin", "put", FLAGS, { value })).status).toBe(200);
  };
  await guestList(true);
  const rsvp = await suite.staff("rsvp", "rsvp_team");
  const on: GuestsSuite["on"] = (subject, method, projectId, path, body) =>
    suite.call(subject, method, `${WEDDINGS}/${projectId}${path}`, body);

  return {
    ...functions,
    invite: (projectId, body, subject = rsvp.subject) =>
      on(subject, "post", projectId, "/guests/functions", body),
    rsvp,
    guestList,
    on,
    guestWedding: async (name, ...team) => {
      const projectId = await functions.wedding(name);
      const place = { projectId, projectRole: "staff", status: "active" } as const;
      await suite.prisma.projectMember.createMany({
        data: [rsvp, ...team].map(({ userId }) => ({ ...place, userId })),
      });
      return projectId;
    },
    showFamily: async (projectId, isShownToFamily = true, subject = rsvp.subject) => {
      const { data } = (await on(subject, "get", projectId, "/guest-settings")).body;
      const { canAskIdentity: _readOnly, ...settings } = data as GuestSettings;
      const next = { ...settings, isShownToFamily };
      expect((await on(subject, "put", projectId, "/guest-settings", next)).status).toBe(200);
    },
    household: async (projectId, extra = {}) => {
      const body = { name: "Sen family", side: "bride", guests: [{ firstName: "Asha" }], ...extra };
      const res = await on(rsvp.subject, "post", projectId, "/households", body);
      expect(res.body).toMatchObject({ data: {} });
      expect(res.status).toBe(201);
      return res.body.data as Household;
    },
    answer: async (projectId, guestId, functionId, status) => {
      const told = { respondedAt: new Date(), responseSource: "ampm_call" } as const;
      await suite.prisma.guestFunctionAttendance.create({
        data: { projectId, guestId, functionId, status, ...(status === "no_response" ? {} : told) },
      });
    },
  };
}
