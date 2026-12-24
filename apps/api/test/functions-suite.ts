import { expect } from "vitest";

import type { WeddingFunction } from "@ampm/core";

import { startWeddings, WEDDINGS, YEAR, type WeddingsSuite } from "./weddings-suite.js";

const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };

export const NOBODY = "0192f3a0-7d3e-7b1a-9c2f-0000000000ff";
export const LAKE = "lake-pavilion-udaipur";
export const FORT = "rose-fort-jaipur";
/** The middle day of a suite wedding, which runs from the 20th to the 22nd. */
export const DAY = `${YEAR}-11-21`;

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

/** The weddings suite with functions on them: weddings at the Lake Pavilion, and a sangeet for each. */
export interface FunctionsSuite {
  readonly suite: WeddingsSuite;
  /** The kind of function with this key, by its id. */
  type(key: string): string;
  /** The first venue of a seeded hotel, by the hotel's slug. */
  venue(slug: string): { readonly id: string; readonly hotelId: string; readonly name: string };
  /** A new wedding whose main hotel is the Lake Pavilion, with its dates still tentative. */
  wedding(name: string, extra?: object): Promise<string>;
  /** One request to a wedding's functions, `path` being what follows `/functions`. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** What a request for a sangeet on the middle day says. */
  sangeet(extra?: object): object;
  /** Puts one on a wedding, as its project manager. */
  add(projectId: string, extra?: object): Promise<WeddingFunction>;
  /** The names of a wedding's functions, in the order it lists them. */
  names(projectId: string): Promise<string[]>;
}

/**
 * Starts the weddings suite (`startWeddings`) with what the functions suites share.
 *
 * @example
 * let functions: FunctionsSuite;
 * beforeAll(async () => (functions = await startFunctions("E2E-WedFunctions")));
 */
export async function startFunctions(tag: string): Promise<FunctionsSuite> {
  const suite = await startWeddings(tag);
  const { prisma, call } = suite;
  const kinds = await prisma.functionType.findMany({ select: { id: true, typeKey: true } });
  const types = new Map(kinds.map(({ id, typeKey }) => [typeKey, id]));
  const venues = new Map<string, { id: string; hotelId: string; name: string }>();
  for (const slug of [LAKE, FORT]) {
    const { name, hotelId, id } = await prisma.hotelVenue.findFirstOrThrow({
      where: { hotel: { slug }, deletedAt: null },
      orderBy: { name: "asc" },
    });
    venues.set(slug, { id, hotelId, name });
  }
  const seeded = <T>(map: ReadonlyMap<string, T>, key: string): T => {
    const value = map.get(key);
    if (value === undefined) throw new Error(`${key} is not seeded`);
    return value;
  };
  const type = (key: string) => seeded(types, key);
  const venue = (slug: string) => seeded(venues, slug);
  const at: FunctionsSuite["at"] = (subject, method, projectId, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/functions${path}`, body);
  const sangeet = (extra: object = {}) => ({
    functionTypeId: type("sangeet"),
    name: "Sangeet",
    functionDate: DAY,
    ...extra,
  });

  return {
    suite,
    type,
    venue,
    at,
    sangeet,
    wedding: async (name, extra = {}) => {
      const place = { primaryHotelId: venue(LAKE).hotelId };
      const body = await suite.minimal(name, { link: NOTHING, ...place, ...extra });
      const res = await call("local:admin", "post", WEDDINGS, body);
      expect(res.status).toBe(201);
      return res.body.data.projectId as string;
    },
    add: async (projectId, extra) => {
      const res = await at("local:pm", "post", projectId, "", sangeet(extra));
      expect(res.body).toMatchObject({ data: {} });
      expect(res.status).toBe(201);
      return res.body.data as WeddingFunction;
    },
    names: async (projectId) => {
      const res = await at("local:pm", "get", projectId);
      expect(res.status).toBe(200);
      return (res.body.data.items as WeddingFunction[]).map(({ name }) => name);
    },
  };
}

/** What a refused request says, by the field it says it on. */
export function faultsOf(res: Awaited<ReturnType<Call>>): Record<string, string> {
  expect(res.status).toBe(400);
  const details = res.body.error.details as { path: string; message: string }[];
  return Object.fromEntries(details.map(({ path, message }) => [path, message]));
}

/** Why a request was refused, in the words its caller reads. */
export const messageOf = (res: Awaited<ReturnType<Call>>): string => res.body.error.message;

/** What the audit holds of one record, the oldest first. */
export const auditsOf = ({ prisma }: WeddingsSuite, entityId: string) =>
  prisma.auditEvent.findMany({
    where: { entityId },
    orderBy: { occurredAt: "asc" },
    select: { action: true, projectId: true, beforeJson: true, afterJson: true },
  });
