/*
 * The run of show of Rhea's Sangeet (module F, phase 4, D-407): ten moments from the sound check to the last songs, the
 * version the crew was sent, and what changed since. Synthetic throughout, and made once.
 */
import { indiaDay, indiaMoment, type SentCue } from "@ampm/core";

import { toSentCue } from "../src/modules/run-of-show/run-of-show.view.js";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const DAY_MS = 24 * 60 * 60 * 1000;

interface Moment {
  readonly from: string;
  readonly to?: string;
  /** The morning after the function's own day. */
  readonly isNextDay?: true;
  readonly cue: string;
  readonly by?: string;
  readonly notes?: string;
}

const MOMENTS: readonly Moment[] = [
  { from: "16:30", to: "17:30", cue: "Sound check", by: "Bass Theory" },
  { from: "18:15", cue: "Lights on, lawn and stage", by: "Light crew" },
  { from: "19:15", to: "19:45", cue: "Dhol at the main gate" },
  { from: "19:30", to: "20:15", cue: "Guests arrive", notes: "Welcome drinks on the lawn" },
  { from: "20:15", to: "21:30", cue: "Family performances", notes: "Both families, six songs" },
  { from: "21:30", cue: "Couple's dance", notes: "Haze on, spot from the left" },
  { from: "21:45", to: "23:00", cue: "Dinner opens", by: "Hotel kitchen" },
  { from: "22:30", to: "23:45", cue: "DJ set", by: "Bass Theory" },
  { from: "00:15", to: "01:00", isNextDay: true, cue: "Last songs" },
  {
    from: "01:00",
    isNextDay: true,
    cue: "Lawn lights off",
    notes: "The hotel's rule is one o'clock",
  },
];

/** What the crew was sent says fifteen minutes later for the dance. */
const beforeTheChange = (cue: SentCue): SentCue =>
  cue.title === "Couple's dance"
    ? { ...cue, startsAt: new Date(Date.parse(cue.startsAt) + 15 * 60_000).toISOString() }
    : cue;

/** What a cue is read with to be sent. */
export const CUE = {
  include: {
    owner: { select: { name: true } },
    assignment: { select: { vendor: { select: { name: true } } } },
  },
} as const satisfies Omit<Prisma.RunOfShowItemFindManyArgs, "where">;

/** Seeds it; run after the wedding's functions. */
export async function seedWeddingRunOfShow(
  prisma: PrismaClient,
  { projectId, leadUserId }: SeedWedding,
): Promise<void> {
  if ((await prisma.runOfShowItem.count({ where: { projectId } })) > 0) return;
  const sangeet = await prisma.weddingFunction.findFirst({
    where: { projectId, name: "Sangeet", deletedAt: null },
    select: { id: true, functionDate: true },
  });
  if (!sangeet) return;
  const at = { projectId, functionId: sangeet.id };
  const moment = (time: string, isNextDay = false) => {
    const day = new Date(sangeet.functionDate.getTime() + (isNextDay ? DAY_MS : 0));
    return indiaMoment(indiaDay(day), time);
  };
  await prisma.runOfShowItem.createMany({
    data: MOMENTS.map(({ from, to, isNextDay, cue, by, notes }, index) => ({
      ...at,
      sequence: index + 1,
      plannedStart: moment(from, isNextDay),
      plannedEnd: to ? moment(to, isNextDay) : null,
      cue,
      notes: notes ?? null,
      // Whoever runs the wedding calls what is nobody else's.
      ...(by ? { ownerName: by } : { ownerUserId: leadUserId }),
      createdBy: leadUserId,
    })),
  });
  const orderBy = [{ plannedStart: "asc" }, { sequence: "asc" }] as const;
  const rows = await prisma.runOfShowItem.findMany({ where: at, orderBy: [...orderBy], ...CUE });
  const cues = rows.map(toSentCue).map((cue) => ({ ...beforeTheChange(cue) }));
  await prisma.runOfShowVersion.create({ data: { ...at, version: 1, cues, sentBy: leadUserId } });
}
