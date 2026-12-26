import { expect } from "vitest";

import type {
  ArtistBooking,
  ArtistCreateInput,
  FunctionProduction,
  ProductionItem,
  ProductionItemCreateInput,
  ProductionStatus,
} from "@ampm/core";

import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const PM = "local:pm";

/** One function of one wedding. */
export interface Stage {
  readonly projectId: string;
  readonly functionId: string;
}

/** The suite of the wedding day with a wedding that has a stage, and those who work on it. */
export interface ProductionSuite {
  readonly day: WeddingDaySuite;
  readonly vendors: Login;
  readonly hospitality: Login;
  readonly creative: Login;
  /** The suite's own wedding, with all three on its team. */
  readonly stage: Stage;
  /** The page's part of the wedding's first function, as its Project Manager reads it. */
  read(on?: Stage): Promise<FunctionProduction>;
  /** Adds an act as the Project Manager: Bass Theory's set, unless told otherwise. */
  act(extra?: Partial<ArtistCreateInput>, on?: Stage): Promise<ArtistBooking>;
  /** What is sent for one. */
  actOf(extra?: Partial<ArtistCreateInput>, on?: Stage): ArtistCreateInput;
  /** Adds a thing as the Project Manager: a generator, unless told otherwise. */
  thing(extra?: Partial<ProductionItemCreateInput>, on?: Stage): Promise<ProductionItem>;
  thingOf(extra?: Partial<ProductionItemCreateInput>, on?: Stage): ProductionItemCreateInput;
  /** Moves a thing as Hospitality, at the version it now has. */
  move(on: Stage, itemId: string, status: ProductionStatus): Promise<void>;
}

/**
 * Starts the suite of the wedding day (`startWeddingDay`) with what the suites of a stage share.
 *
 * @example
 * let production: ProductionSuite;
 * beforeAll(async () => (production = await startProduction("E2E-Production")));
 */
export async function startProduction(tag: string): Promise<ProductionSuite> {
  const day = await startWeddingDay(tag);
  const vendors = await day.suite.staff("vc", "vendor_coordinator");
  const hospitality = await day.suite.staff("hl", "hospitality");
  const creative = await day.suite.staff("cd", "creative");
  const stage = await day.dayWedding(`${tag} Asha`, vendors, hospitality, creative);

  const read: ProductionSuite["read"] = async ({ projectId } = stage) => {
    const res = await day.on(PM, "get", projectId, "/production");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data.functions[0];
  };
  /** What the wedding has after a request that it did not have before. */
  const added = async <Kind extends "artists" | "items">(kind: Kind, on: Stage, body: object) => {
    const known = (await read(on))[kind].map(({ id }) => id);
    const res = await day.on(PM, "post", on.projectId, `/production/${kind}`, body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const rows: FunctionProduction[Kind] = (await read(on))[kind];
    const made = rows.find(({ id }) => !known.includes(id));
    if (!made) throw new Error("nothing was added");
    return made as FunctionProduction[Kind][number];
  };
  const actOf: ProductionSuite["actOf"] = (extra = {}, { functionId } = stage) => ({
    functionId,
    performance: "Sangeet set",
    artistName: "Bass Theory",
    vendorOptionId: null,
    startsAt: null,
    endsAt: null,
    hospitality: null,
    travel: null,
    ...extra,
  });
  const thingOf: ProductionSuite["thingOf"] = (extra = {}, { functionId } = stage) => ({
    functionId,
    category: "power",
    description: "Generator, 62 kVA",
    quantity: 1,
    ownerId: null,
    vendorOptionId: null,
    checkId: null,
    readyBy: null,
    notes: null,
    ...extra,
  });

  return {
    day,
    vendors,
    hospitality,
    creative,
    stage,
    read,
    actOf,
    thingOf,
    act: (extra, on = stage) => added("artists", on, actOf(extra, on)),
    thing: (extra, on = stage) => added("items", on, thingOf(extra, on)),
    move: async (on, itemId, status) => {
      const item = (await read(on)).items.find(({ id }) => id === itemId);
      const path = `/production/items/${itemId}/status`;
      const body = { status, version: item?.version ?? 0 };
      const res = await day.on(hospitality.subject, "put", on.projectId, path, body);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
    },
  };
}
