/*
 * Who of AMPM's is where at Rhea's wedding (module M, phase 4, D-409): each at the functions they are needed at, the lead
 * for sixteen hours on the Sangeet's day, and one shift that is new since everybody was sent their times. Synthetic
 * throughout, and made once.
 */
import { indiaDay, indiaMoment, type OnSiteRole } from "@ampm/core";

import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const DAY_MS = 24 * 60 * 60 * 1000;

interface Times {
  readonly at: "Mehendi" | "Haldi" | "Sangeet" | "Pheras";
  readonly from: string;
  /** On the clock; before `from` it is the next morning's. */
  readonly to: string;
  readonly role: OnSiteRole;
  readonly notes?: string;
  readonly isNew?: true;
}

const LEAD: readonly Times[] = [
  { at: "Mehendi", from: "12:00", to: "20:30", role: "function_lead" },
  { at: "Haldi", from: "07:00", to: "14:00", role: "function_lead" },
  { at: "Sangeet", from: "16:00", to: "01:00", role: "function_lead" },
  { at: "Pheras", from: "13:00", to: "00:30", role: "function_lead" },
];
const DESIGN: readonly Times[] = [
  { at: "Mehendi", from: "08:00", to: "16:00", role: "design" },
  { at: "Haldi", from: "06:30", to: "10:30", role: "design", notes: "Flowers come at six" },
  { at: "Sangeet", from: "11:00", to: "19:00", role: "design" },
];
const VENDORS: readonly Times[] = [
  { at: "Sangeet", from: "14:00", to: "01:30", role: "vendor_liaison" },
  { at: "Pheras", from: "12:00", to: "23:00", role: "vendor_liaison", isNew: true },
];
const GUESTS: readonly Times[] = [
  { at: "Mehendi", from: "09:00", to: "20:30", role: "guests" },
  { at: "Sangeet", from: "16:00", to: "01:30", role: "guests", notes: "Buses at the porch" },
];

/** Seeds it; run after the wedding's functions and its team. */
export async function seedWeddingRoster(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId, staffUserId, vendorsUserId, guestsUserIds } = wedding;
  if ((await prisma.staffAssignment.count({ where: { projectId } })) > 0) return;
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, name: true, functionDate: true },
  });
  const [guestsUserId] = guestsUserIds;
  const roster = [
    { userId: leadUserId, times: LEAD },
    { userId: staffUserId, times: DESIGN },
    { userId: vendorsUserId, times: VENDORS },
    ...(guestsUserId ? [{ userId: guestsUserId, times: GUESTS }] : []),
  ];
  const toldAt = new Date();
  const data = roster.flatMap(({ userId, times }) =>
    times.flatMap(({ at, from, to, role, notes, isNew }) => {
      const on = functions.find(({ name }) => name === at);
      if (!on) return [];
      const next = new Date(on.functionDate.getTime() + (to < from ? DAY_MS : 0));
      return {
        projectId,
        functionId: on.id,
        userId,
        onSiteRole: role,
        shiftStart: indiaMoment(indiaDay(on.functionDate), from),
        shiftEnd: indiaMoment(indiaDay(next), to),
        notes: notes ?? null,
        ...(isNew ? {} : { status: "confirmed" as const, toldAt }),
        createdBy: leadUserId,
      };
    }),
  );
  await prisma.staffAssignment.createMany({ data });
}
