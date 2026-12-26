/*
 * Who performs at Rhea's Sangeet and what its stage needs (module H, phase 4, D-405): four acts, one with nobody yet, and
 * the stage, light, sound and power, the generator behind its check. Synthetic throughout, and made once.
 */
import { indiaMoment } from "@ampm/core";

import { isoDay } from "../src/db/stored-times.js";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

type Act = Omit<Prisma.ArtistBookingUncheckedCreateInput, "projectId" | "functionId"> & {
  readonly from: string;
  readonly to?: string;
};
type Thing = Omit<Prisma.ProductionItemUncheckedCreateInput, "projectId" | "functionId"> & {
  readonly by: string;
  /** The check it stands behind. */
  readonly behind?: string;
};

const ACTS: readonly Act[] = [
  {
    performance: "Dhol at the main gate",
    artistName: "Mewar Dhol Party",
    status: "confirmed",
    from: "19:15",
    to: "19:45",
  },
  { performance: "Shehnai, live", from: "19:30", to: "20:15" },
  {
    performance: "Family performances",
    artistName: "Both families",
    status: "confirmed",
    from: "20:30",
    to: "21:15",
  },
  {
    performance: "DJ set",
    artistName: "Bass Theory",
    status: "held",
    hospitality: "A room to change in, dinner for three",
    travel: "By car from Jaipur, back the same night",
    from: "22:30",
    to: "23:45",
  },
];

const THINGS: readonly Thing[] = [
  { category: "stage", description: "Stage, 24 by 16 feet", status: "ordered", by: "14:00" },
  { category: "lighting", description: "Stage and lawn lights", status: "ordered", by: "14:00" },
  {
    category: "power",
    description: "Generator, 62 kVA",
    status: "ordered",
    notes: "Tested under full load with the hotel's engineer",
    behind: "Backup generator tested",
    by: "15:30",
  },
  {
    category: "sound",
    description: "Cordless microphones",
    quantity: 4,
    behind: "Sound check",
    by: "16:30",
  },
];

/** Seeds them; run after the wedding's vendors and its checks. */
export async function seedWeddingProduction(
  prisma: PrismaClient,
  { projectId, leadUserId }: SeedWedding,
): Promise<void> {
  if ((await prisma.artistBooking.count({ where: { projectId } })) > 0) return;
  const sangeet = await prisma.weddingFunction.findFirst({
    where: { projectId, name: "Sangeet", deletedAt: null },
    select: {
      id: true,
      functionDate: true,
      checklist: { select: { items: { select: { id: true, title: true } } } },
    },
  });
  if (!sangeet) return;
  const at = { projectId, functionId: sangeet.id, createdBy: leadUserId };
  const moment = (time: string) => indiaMoment(isoDay(sangeet.functionDate), time);
  const checkOf = (title: string | undefined) =>
    sangeet.checklist?.items.find((item) => item.title === title)?.id ?? null;
  await prisma.artistBooking.createMany({
    data: ACTS.map(({ from, to, ...act }) => ({
      ...at,
      ...act,
      startsAt: moment(from),
      endsAt: to === undefined ? null : moment(to),
    })),
  });
  await prisma.productionItem.createMany({
    data: THINGS.map(({ by, behind, ...thing }) => ({
      ...at,
      ...thing,
      ownerUserId: leadUserId,
      readyBy: moment(by),
      checklistItemId: checkOf(behind),
    })),
  });
}
