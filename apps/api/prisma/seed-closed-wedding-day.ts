/*
 * The two evenings of the closed sample wedding as they went (D-432): what was checked, called and staffed, the one thing
 * that went wrong, and the list the wedding was closed by. Synthetic throughout.
 */
import { CLOSING_TITLES, closingKey, type OnSiteRole } from "@ampm/core";

import { toSentCue } from "../src/modules/run-of-show/run-of-show.view.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { seedClosedGuests } from "./seed-closed-wedding-guests.js";
import type { ClosedParts } from "./seed-closed-wedding.js";
import { CUE } from "./seed-wedding-run-of-show.js";

/** How the crew is sent its shifts: the afternoon before the first evening. */
const TOLD = [-1, "16:00"] as const;

interface Moment {
  readonly cue: string;
  /** What was planned, and what it was; none of the latter for one that was left out. */
  readonly planned: string;
  readonly was: readonly [from: string, to: string] | null;
  readonly by?: string;
  readonly skipReason?: string;
}

const EVENINGS: readonly {
  readonly name: string;
  readonly day: number;
  readonly moments: readonly Moment[];
}[] = [
  {
    name: "Sangeet",
    day: 0,
    moments: [
      { cue: "Doors open", planned: "19:30", was: ["19:34", "20:15"] },
      { cue: "Welcome by the couple", planned: "20:15", was: ["20:21", "20:30"] },
      { cue: "The cousins’ medley", planned: "20:30", was: ["20:44", "20:59"], by: "Sound desk" },
      {
        ...{ cue: "Boats with lanterns", planned: "21:15", was: null, by: "Boat house" },
        skipReason: "Too much wind on the lake",
      },
      { cue: "Dinner is called", planned: "21:45", was: ["21:47", "22:50"] },
      { cue: "Last songs", planned: "23:15", was: ["23:16", "23:48"], by: "Sound desk" },
    ],
  },
  {
    name: "Pheras",
    day: 1,
    moments: [
      { cue: "The procession arrives", planned: "17:30", was: ["17:41", "18:02"] },
      { cue: "Garlands", planned: "18:00", was: ["18:09", "18:20"] },
      { cue: "The seven steps", planned: "18:45", was: ["18:50", "19:32"] },
      { cue: "Family portraits", planned: "19:40", was: ["19:44", "20:25"], by: "Photographer" },
    ],
  },
];

/** The cues with their real times, and the plan the crew had. */
async function seedCues(prisma: Prisma.TransactionClient, wedding: ClosedParts): Promise<void> {
  const { projectId, leadUserId, functionIds, at } = wedding;
  for (const { name, day, moments } of EVENINGS) {
    const where = { projectId, functionId: functionIds.get(name) ?? "" };
    await prisma.runOfShowItem.createMany({
      data: moments.map(({ cue, planned, was, by, skipReason }, index) => ({
        ...{ ...where, sequence: index + 1, cue, plannedStart: at(day, planned) },
        ...(by ? { ownerName: by } : { ownerUserId: leadUserId }),
        ...(was
          ? { status: "done" as const, actualStart: at(day, was[0]), actualEnd: at(day, was[1]) }
          : { status: "skipped" as const, skipReason: skipReason ?? null }),
        ...{ version: 3, createdBy: leadUserId, createdAt: at(-9, "12:00") },
      })),
    });
    const orderBy = { sequence: "asc" } as const;
    const rows = await prisma.runOfShowItem.findMany({ where, orderBy, ...CUE });
    const cues = rows.map((row) => ({ ...toSentCue(row) }));
    const sent = { sentBy: leadUserId, sentAt: at(...TOLD) };
    await prisma.runOfShowVersion.create({ data: { ...where, version: 1, cues, ...sent } });
  }
}

interface TemplateItem {
  readonly title: string;
  readonly isRequired: boolean;
  readonly ownerName: string | null;
  readonly minutesBefore: number | null;
}

/** AMPM's own checks of each evening, all of them done the day before. */
async function seedChecks(prisma: Prisma.TransactionClient, wedding: ClosedParts): Promise<void> {
  const { projectId, leadUserId: createdBy, functionIds, at } = wedding;
  const template = await prisma.checklistTemplate.findUnique({
    where: { templateKey: "function_readiness" },
  });
  if (!template) return;
  const done = { status: "done", completedBy: createdBy, completedAt: at(-1, "18:30") } as const;
  for (const functionId of functionIds.values()) {
    const items = (template.itemsJson as unknown as readonly TemplateItem[]).map(
      (item, position) => ({
        ...{ ...item, ...done, position, createdBy },
        ...(item.ownerName === null ? { ownerUserId: createdBy } : {}),
      }),
    );
    const list = { projectId, functionId, templateId: template.id, createdBy };
    await prisma.checklist.create({
      data: { ...list, entityType: "function", items: { create: items } },
    });
  }
}

/** Who was there, and when they came and went. */
async function seedShifts(prisma: Prisma.TransactionClient, wedding: ClosedParts): Promise<void> {
  const { projectId, functionIds, at, leadUserId, staffUserId, vendorsUserId } = wedding;
  const host = wedding.guestsUserIds.at(-1) ?? leadUserId;
  const people: readonly (readonly [string, OnSiteRole])[] = [
    [leadUserId, "function_lead"],
    [host, "hospitality_desk"],
    [vendorsUserId, "vendor_liaison"],
    [staffUserId, "design"],
  ];
  const evenings = [
    { name: "Sangeet", day: 0, from: "16:00", to: "23:55", on: "15:52", off: "23:58" },
    { name: "Pheras", day: 1, from: "14:00", to: "21:30", on: "14:06", off: "21:24" },
  ];
  await prisma.staffAssignment.createMany({
    data: evenings.flatMap(({ name, day, from, to, on, off }) =>
      people.map(([userId, onSiteRole]) => ({
        ...{ projectId, userId, onSiteRole, functionId: functionIds.get(name) ?? null },
        ...{ shiftStart: at(day, from), shiftEnd: at(day, to), status: "off_duty" as const },
        ...{ toldAt: at(...TOLD), onDutyAt: at(day, on), offDutyAt: at(day, off) },
        createdBy: leadUserId,
      })),
    ),
  });
}

/** What went wrong at the Sangeet, and what fixed it. */
async function seedIncident(prisma: Prisma.TransactionClient, wedding: ClosedParts): Promise<void> {
  const { projectId, functionIds, at, leadUserId, vendorsUserId } = wedding;
  const fixed = "The boats stayed in. The lanterns were hung along the terrace instead.";
  const line = (kind: "reported" | "started" | "fixed" | "closed", time: string, by: string) => ({
    ...{ kind, happenedAt: at(0, time), authorUserId: by },
    body: kind === "fixed" ? fixed : null,
  });
  await prisma.incident.create({
    data: {
      ...{ projectId, functionId: functionIds.get("Sangeet") ?? null, category: "safety" },
      ...{ severity: "high", title: "Too much wind for the boats", status: "closed" },
      ...{ reportedByUserId: vendorsUserId, reportedAt: at(0, "20:48"), openSince: at(0, "20:48") },
      ...{ assignedUserId: vendorsUserId, resolvedAt: at(0, "21:06"), resolutionNotes: fixed },
      ...{ resolvedByUserId: vendorsUserId, closedAt: at(1, "10:15") },
      updates: {
        create: [
          line("reported", "20:48", vendorsUserId),
          line("started", "20:52", vendorsUserId),
          line("fixed", "21:06", vendorsUserId),
          { ...line("closed", "21:06", leadUserId), happenedAt: at(1, "10:15") },
        ],
      },
    },
  });
}

/** The eight things that were settled before it was closed, and what its family was given and said. */
async function seedClosing(prisma: Prisma.TransactionClient, wedding: ClosedParts): Promise<void> {
  const { projectId, leadUserId: createdBy, clientUserId, at } = wedding;
  const done = { status: "done", completedBy: createdBy, completedAt: at(16, "15:40") } as const;
  const items = closingKey.options.map((itemKey, position) => ({
    ...{ ...done, itemKey, position, title: CLOSING_TITLES[itemKey], version: 2, createdBy },
  }));
  await prisma.checklist.create({
    data: { projectId, entityType: "project", createdBy, items: { create: items } },
  });
  const url = "https://photos.example.com/naina-and-kabir";
  await prisma.weddingGallery.create({
    data: { projectId, url, note: "Every picture, and the film from day two", createdBy },
  });
  await prisma.clientFeedback.create({
    data: {
      ...{ projectId, submittedBy: clientUserId, rating: 5, mayQuote: true },
      keepDoing: "Somebody always knew what came next. We never had to ask.",
      submittedAt: at(19, "20:05"),
    },
  });
}

/** Seeds them; run after its functions and its team. */
export async function seedClosedDay(
  prisma: Prisma.TransactionClient,
  wedding: ClosedParts,
): Promise<void> {
  await seedChecks(prisma, wedding);
  await seedCues(prisma, wedding);
  await seedShifts(prisma, wedding);
  await seedIncident(prisma, wedding);
  await seedClosedGuests(prisma, wedding);
  await seedClosing(prisma, wedding);
}
