import { indiaDay } from "@ampm/core";

import { storedDay, storedTime } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { DEMO_USER, type DemoTableRestore } from "./demo-baseline.js";
import {
  clearSampleDesigns,
  writeSampleDesigns,
  type SampleDesignWriter,
} from "./sample-designs.js";
import { clearSampleGuests, writeSampleGuests, type SampleGuestWriter } from "./sample-guests.js";
import { clearSampleMenus, writeSampleMenus, type SampleMenuWriter } from "./sample-menus.js";
import { clearSampleFiles, writeSampleFiles, type SampleFileWriter } from "./sample-files.js";
import {
  clearSampleVendors,
  writeSampleVendors,
  type SampleVendorWriter,
} from "./sample-vendors.js";

/*
 * The one wedding a demo prospect may look around (P-7, AC-03.5, D-316): invented people at invented places,
 * marked `is_demo` so that no member of staff ever meets it. The seed and the nightly restore both write it from here,
 * with its vendors (`sample-vendors.ts`), its designs (`sample-designs.ts`), its files (`sample-files.ts`) and its guests
 * (`sample-guests.ts`) and menus (`sample-menus.ts`). Its days are set anew each time, so it is always a few months off. Later parts of a wedding add
 * their sample rows here.
 */

/** Fixed ids, so a page a prospect has open is still there after the nightly restore. */
const id = (last: string): string => `0192f3a0-7d3e-7b1a-9c2f-0000000005${last}`;

export const SAMPLE_WEDDING = {
  id: id("01"),
  accountId: id("02"),
  code: "AMPM-SAMPLE",
  name: "Riya & Arjun",
  /** The place it is in, when AMPM has it among its destinations. */
  place: "Jaipur",
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
/** About three months and a week ahead, then on to the next Friday. */
const DAYS_AHEAD = 96;
const DAYS_LONG = 2;
const FRIDAY = 5;

/**
 * The first day of the sample wedding: a Friday, at least 96 days from today in India.
 *
 * @example
 * sampleWeddingStart(new Date("2026-12-22T06:00:00Z")); // Friday 2 April 2027
 */
export function sampleWeddingStart(now: Date): Date {
  const ahead = new Date(storedDay(indiaDay(now)).getTime() + DAYS_AHEAD * DAY_MS);
  const toFriday = (FRIDAY - ahead.getUTCDay() + 7) % 7;
  return new Date(ahead.getTime() + toFriday * DAY_MS);
}

const AT_THE_HOTEL = "At the hotel, Jaipur";
const VENUES = {
  courtyard: { id: id("11"), name: "Zenana Courtyard", address: AT_THE_HOTEL },
  terrace: { id: id("12"), name: "Rooftop Terrace", address: AT_THE_HOTEL },
  lawn: { id: id("13"), name: "Fountain Lawn", address: AT_THE_HOTEL },
  hall: { id: id("14"), name: "Darbar Hall", address: AT_THE_HOTEL },
} as const;

/** When it starts and ends (null for no end written), what happens, and a word more about it. */
type Line = readonly [from: string, to: string | null, title: string, description?: string];

interface SampleFunction {
  readonly id: string;
  /** Its kind, by the key that never changes. */
  readonly type: string;
  /** Which day of the wedding, the first being 0. */
  readonly day: number;
  readonly from: string;
  readonly to: string;
  readonly venue: keyof typeof VENUES;
  readonly details: Pick<
    Prisma.WeddingFunctionUncheckedCreateInput,
    "name" | "guestEstimate" | "theme" | "dressCode" | "status"
  >;
  readonly programme: readonly Line[];
}

const FUNCTIONS: readonly SampleFunction[] = [
  {
    id: id("21"),
    type: "mehendi",
    day: 0,
    from: "16:00",
    to: "20:00",
    venue: "courtyard",
    details: {
      name: "Mehendi",
      guestEstimate: 160,
      theme: "Henna, folk music and chaat",
      dressCode: "Greens, and sleeves that roll up",
      status: "confirmed",
    },
    programme: [
      ["16:00", null, "The henna artists begin", "Riya first, then both families"],
      ["17:00", "19:00", "Folk singers from Jaisalmer"],
      ["18:00", "20:00", "Chaat counters open"],
    ],
  },
  {
    id: id("22"),
    type: "haldi",
    day: 1,
    from: "10:00",
    to: "13:00",
    venue: "terrace",
    details: {
      name: "Haldi",
      guestEstimate: 110,
      theme: "Marigolds, then brunch",
      dressCode: "Yellow, and clothes that may stain",
      status: "confirmed",
    },
    programme: [
      ["10:00", "11:30", "The haldi", "Both families, one after the other"],
      ["11:30", "13:00", "Brunch on the terrace"],
    ],
  },
  {
    id: id("23"),
    type: "sangeet",
    day: 1,
    from: "19:30",
    to: "00:30",
    venue: "lawn",
    details: {
      name: "Sangeet",
      guestEstimate: 240,
      theme: "Family performances, dinner and a DJ",
      dressCode: "Festive, and shoes you can dance in",
      status: "planned",
    },
    programme: [
      ["19:30", "20:15", "Welcome drinks and dhol"],
      ["20:15", "21:15", "Family performances", "Six songs, about an hour"],
      ["21:15", "22:30", "Dinner by the fountains"],
      ["22:30", "00:30", "The DJ plays"],
    ],
  },
  {
    id: id("24"),
    type: "ceremony",
    day: 2,
    from: "18:00",
    to: "23:00",
    venue: "hall",
    details: {
      name: "Wedding",
      guestEstimate: 260,
      theme: "Baraat, varmala, pheras, dinner",
      dressCode: "Indian formal",
      status: "planned",
    },
    programme: [
      ["18:00", "19:00", "The baraat arrives", "From the main gate, with the band"],
      ["19:00", "19:45", "Varmala"],
      ["20:15", "21:45", "Pheras"],
      ["21:00", "23:00", "Dinner in the courtyard"],
    ],
  },
];

/** The slice of a Prisma client the sample is written through: the full client (seed) or a transaction. */
type SampleWriter = SampleDesignWriter &
  SampleFileWriter &
  SampleGuestWriter &
  SampleMenuWriter &
  SampleVendorWriter &
  Pick<
    Prisma.TransactionClient,
    | "clientAccount"
    | "destination"
    | "externalVenue"
    | "functionProgrammeItem"
    | "functionType"
    | "weddingFunction"
    | "weddingProject"
  >;

/** The wedding itself, held by an account of its own that no lead and no login stands behind. */
async function upsertWedding(db: SampleWriter, dateFrom: Date): Promise<void> {
  const { id: projectId, accountId, name, code, place } = SAMPLE_WEDDING;
  await db.clientAccount.upsert({
    where: { id: accountId },
    update: { name, isDemo: true, deletedAt: null },
    create: { id: accountId, name, isDemo: true, status: "active", createdBy: DEMO_USER.id },
  });
  const destination = await db.destination.findFirst({
    where: { name: place, deletedAt: null },
    select: { id: true },
  });
  const fields = {
    name,
    status: "planning",
    dateFrom,
    dateTo: new Date(dateFrom.getTime() + DAYS_LONG * DAY_MS),
    datesTentative: false,
    destinationId: destination?.id ?? null,
    guestEstimate: 260,
    guestEstimateConfirmed: true,
    // A wedding must be led by someone; its team is written out in `sample-team.ts`, and nobody's login.
    projectLeadUserId: DEMO_USER.id,
    isDemo: true,
    deletedAt: null,
  } as const;
  await db.weddingProject.upsert({
    where: { id: projectId },
    update: fields,
    create: { id: projectId, accountId, code, ...fields, createdBy: DEMO_USER.id },
  });
}

/** Takes off everything that hangs under it, and nothing of any other wedding's. */
async function clearParts(db: SampleWriter): Promise<number> {
  const project = { id: SAMPLE_WEDDING.id, isDemo: true };
  // Before the designs, which take every question of the sample with them.
  const menus = await clearSampleMenus(db, SAMPLE_WEDDING.id);
  const designs = await clearSampleDesigns(db, SAMPLE_WEDDING.id);
  const vendors = await clearSampleVendors(db, SAMPLE_WEDDING.id);
  const files = await clearSampleFiles(db);
  const guests = await clearSampleGuests(db, SAMPLE_WEDDING.id);
  const lines = await db.functionProgrammeItem.deleteMany({
    where: { weddingFunction: { project } },
  });
  const functions = await db.weddingFunction.deleteMany({ where: { project } });
  const venues = await db.externalVenue.deleteMany({ where: { project } });
  const parts = designs + menus + vendors + files + guests;
  return parts + lines.count + functions.count + venues.count;
}

const linesOf = (programme: readonly Line[]) =>
  programme.map(([from, to, title, description]) => ({
    startTime: storedTime(from),
    endTime: to === null ? null : storedTime(to),
    title,
    description: description ?? null,
    clientVisible: true,
    createdBy: DEMO_USER.id,
  }));

async function writeFunctions(db: SampleWriter, dateFrom: Date): Promise<number> {
  const kinds = await db.functionType.findMany({
    where: { typeKey: { in: FUNCTIONS.map(({ type }) => type) } },
    select: { id: true, typeKey: true },
  });
  const kindIds = new Map(kinds.map((kind) => [kind.typeKey, kind.id]));
  let written = 0;
  for (const { id: functionId, type, day, from, to, venue, details, programme } of FUNCTIONS) {
    const functionTypeId = kindIds.get(type);
    // The migration plants these kinds and none can be deleted: without one the database isn't ours.
    if (!functionTypeId) throw new Error(`sample wedding: there is no kind of function "${type}"`);
    await db.weddingFunction.create({
      data: {
        ...details,
        id: functionId,
        projectId: SAMPLE_WEDDING.id,
        functionTypeId,
        functionDate: new Date(dateFrom.getTime() + day * DAY_MS),
        startTime: storedTime(from),
        endTime: storedTime(to),
        venueKind: "external_venue",
        externalVenueId: VENUES[venue].id,
        createdBy: DEMO_USER.id,
        programme: { create: linesOf(programme) },
      },
    });
    written += 1 + programme.length;
  }
  return written;
}

/**
 * Puts the sample wedding back as it is written here, its days a few months from now. Requires the demo
 * user ([[upsertDemoUser]]) and the kinds of function, which come with their migration.
 *
 *   await restoreSampleWedding(tx, new Date());
 */
export async function restoreSampleWedding(db: SampleWriter, now: Date): Promise<DemoTableRestore> {
  const dateFrom = sampleWeddingStart(now);
  const deleted = await clearParts(db);
  await upsertWedding(db, dateFrom);
  const venues = Object.values(VENUES).map((venue) => ({
    ...venue,
    projectId: SAMPLE_WEDDING.id,
    createdBy: DEMO_USER.id,
  }));
  await db.externalVenue.createMany({ data: venues });
  const functions = await writeFunctions(db, dateFrom);
  const functionIds = new Map(FUNCTIONS.map((fn) => [fn.type, fn.id]));
  const vendors = await writeSampleVendors(db, SAMPLE_WEDDING.id, functionIds, now);
  const designs = await writeSampleDesigns(db, SAMPLE_WEDDING.id, functionIds, now);
  const files = await writeSampleFiles(db, SAMPLE_WEDDING.id, now);
  const guests = await writeSampleGuests(db, SAMPLE_WEDDING.id, functionIds, now);
  const menus = await writeSampleMenus(db, SAMPLE_WEDDING.id, functionIds, now);
  const parts = vendors + designs + files + guests + menus;
  const inserted = 1 + venues.length + functions + parts;
  return { table: "wedding_projects", deleted, inserted };
}
