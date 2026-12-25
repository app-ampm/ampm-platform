import type { AttendanceStatus, DietaryPreference } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { DEMO_USER } from "./demo-baseline.js";

/*
 * The guests of the sample wedding (D-377): 96 homes and 264 people, of whom 200 come. A demo prospect reads only how
 * many (permission-matrix §6), so nobody here has a name of their own, a number or a word about them: the homes are
 * counted out by the patterns below, the same every night.
 */

type FunctionKind = "mehendi" | "haldi" | "sangeet" | "ceremony";

/** Fixed ids, as all of the sample has. */
const idOf = (kind: "a" | "b", number: number): string =>
  `0192f3a0-7d3e-7b1a-9c2f-0001${kind}${String(number).padStart(7, "0")}`;

const HOMES = 96;
/** How many are in one home after the other. The fourth of a home is a child. */
const PEOPLE = [3, 2, 4, 2] as const;
/** What one home after the other says: for every nine that come, one can't and two have still to say. */
const ANSWERS: readonly AttendanceStatus[] = [
  ...Array.from({ length: 9 }, () => "attending" as const),
  "not_attending",
  "no_response",
  "no_response",
];
const EATS: readonly DietaryPreference[] = ["veg", "non_veg", "veg", "jain", "veg", "non_veg"];
/** The wedding asks everybody, and the smaller functions some of the homes. */
const ASKED: Readonly<Record<FunctionKind, (home: number) => boolean>> = {
  mehendi: (home) => home % 5 < 3,
  haldi: (home) => home % 5 < 2,
  sangeet: (home) => home % 8 < 7,
  ceremony: () => true,
};
const KINDS = Object.keys(ASKED).filter((kind): kind is FunctionKind => kind in ASKED);
const ANSWERED_DAYS_AGO = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

/** One of a list that starts again when it ends. */
function nth<T>(list: readonly T[], at: number): T {
  const found = list[at % list.length];
  if (found === undefined) throw new Error("sample wedding: an empty pattern");
  return found;
}

/** Its side changes with each run of `PEOPLE`, so that both have as many. */
const sideOf = (home: number) =>
  Math.floor(home / PEOPLE.length) % 2 === 0 ? ("bride" as const) : ("groom" as const);

interface SampleGuest {
  readonly id: string;
  readonly home: number;
  readonly place: number;
  readonly eats: DietaryPreference;
}

const homes = Array.from({ length: HOMES }, (_, home) => home);
const GUESTS: readonly SampleGuest[] = homes
  .flatMap((home) => Array.from({ length: nth(PEOPLE, home) }, (_, place) => ({ home, place })))
  .map((guest, number) => ({ ...guest, id: idOf("b", number), eats: nth(EATS, number) }));

/** The slice of a Prisma client this part is written through. */
export type SampleGuestWriter = Pick<
  Prisma.TransactionClient,
  "familyGroup" | "guest" | "guestFunctionAttendance" | "weddingGuestSettings"
>;

/** Takes them off, with what they were asked to: before its functions, which their answers name. */
export async function clearSampleGuests(db: SampleGuestWriter, projectId: string): Promise<number> {
  const where = { project: { id: projectId, isDemo: true } };
  const answers = await db.guestFunctionAttendance.deleteMany({ where: { guest: where } });
  const guests = await db.guest.deleteMany({ where });
  const households = await db.familyGroup.deleteMany({ where });
  const settings = await db.weddingGuestSettings.deleteMany({ where });
  return answers.count + guests.count + households.count + settings.count;
}

function answersOf(
  { id, home }: SampleGuest,
  functionIds: ReadonlyMap<string, string>,
  respondedAt: Date,
) {
  const status = nth(ANSWERS, home);
  const said =
    status === "no_response" ? {} : { respondedAt, responseSource: "self_service" as const };
  return KINDS.filter((kind) => ASKED[kind](home)).flatMap((kind) => {
    const functionId = functionIds.get(kind);
    return functionId === undefined ? [] : [{ guestId: id, functionId, status, ...said }];
  });
}

/** Writes them, with what each home answered some days ago, and shows the numbers. Answers how many rows it wrote. */
export async function writeSampleGuests(
  db: SampleGuestWriter,
  projectId: string,
  functionIds: ReadonlyMap<string, string>,
  now: Date,
): Promise<number> {
  const of = { projectId, createdBy: DEMO_USER.id };
  const households = homes.map((home) => ({
    ...of,
    id: idOf("a", home),
    name: `Sample home ${home + 1}`,
    side: sideOf(home),
    source: "ampm_entry" as const,
  }));
  const guests = GUESTS.map(({ id, home, place, eats }) => ({
    ...of,
    id,
    familyGroupId: idOf("a", home),
    firstName: `Guest ${place + 1}`,
    ageBand: place === 3 ? ("child" as const) : ("adult" as const),
    isGroupPrimary: place === 0,
    dietaryPreference: eats,
    status: "invited" as const,
    source: "ampm_entry" as const,
  }));
  const respondedAt = new Date(now.getTime() - ANSWERED_DAYS_AGO * DAY_MS);
  const answers = GUESTS.flatMap((guest) => answersOf(guest, functionIds, respondedAt)).map(
    (answer) => ({ ...of, ...answer }),
  );
  await db.familyGroup.createMany({ data: households });
  await db.guest.createMany({ data: guests });
  await db.guestFunctionAttendance.createMany({ data: answers });
  await db.weddingGuestSettings.create({ data: { ...of, shownToFamilyAt: now } });
  return households.length + guests.length + answers.length + 1;
}
