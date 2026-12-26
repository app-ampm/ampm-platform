/*
 * What went wrong at Rhea's wedding while it was set up (module M, phase 4, D-411): one the hotel sees to, one a
 * colleague has, and three that were fixed. Synthetic throughout, and made once.
 */
import type { IncidentCategory, IncidentSeverity } from "@ampm/core";

import type { PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const MINUTE_MS = 60_000;

type Who = "lead" | "creative" | "vendors";

interface Line {
  readonly kind: "reported" | "given" | "started" | "note" | "fixed" | "closed";
  /** Minutes after it was reported. */
  readonly after: number;
  readonly by: Who;
  readonly to?: string;
  readonly text?: string;
}

interface Told {
  readonly at: "Mehendi" | "Haldi" | "Sangeet" | null;
  readonly minutesAgo: number;
  readonly category: IncidentCategory;
  readonly severity: IncidentSeverity;
  readonly title: string;
  readonly description?: string;
  readonly status: "assigned" | "in_progress" | "closed";
  readonly holder: { readonly who: Who } | { readonly name: string; readonly phone: string | null };
  readonly nextCheckIn?: number;
  readonly lines: readonly Line[];
}

const INCIDENTS: readonly Told[] = [
  {
    at: "Sangeet",
    minutesAgo: 12,
    category: "venue",
    severity: "high",
    title: "Water near the stage cable",
    description:
      "The sprinkler on the lake side came on during the test build. Power to the stage is off until it’s dry.",
    status: "in_progress",
    holder: { name: "Mr Solanki, hotel engineering", phone: "+911234567890" },
    nextCheckIn: 15,
    lines: [
      { kind: "reported", after: 0, by: "creative" },
      { kind: "given", after: 1, by: "lead", to: "Mr Solanki, hotel engineering" },
      { kind: "started", after: 4, by: "lead" },
      { kind: "note", after: 7, by: "creative", text: "Power is off at the stage. I checked." },
    ],
  },
  {
    at: "Mehendi",
    minutesAgo: 40,
    category: "vendor",
    severity: "medium",
    title: "Two hanging frames came without hooks",
    status: "assigned",
    holder: { who: "vendors" },
    lines: [
      { kind: "reported", after: 0, by: "creative" },
      { kind: "given", after: 3, by: "lead", to: "Vinay Vendors" },
    ],
  },
  {
    at: "Mehendi",
    minutesAgo: 300,
    category: "transport",
    severity: "medium",
    title: "Late van from the airport",
    status: "closed",
    holder: { name: "The car company", phone: null },
    lines: [
      { kind: "reported", after: 0, by: "vendors" },
      { kind: "fixed", after: 22, by: "vendors", text: "A second van was sent" },
      { kind: "closed", after: 40, by: "lead" },
    ],
  },
  {
    at: "Haldi",
    minutesAgo: 1500,
    category: "guest",
    severity: "high",
    title: "A guest felt faint",
    status: "closed",
    holder: { name: "First-aid point", phone: null },
    lines: [
      { kind: "reported", after: 0, by: "lead" },
      { kind: "fixed", after: 9, by: "lead", text: "Water, shade and a nurse. They are fine." },
      { kind: "closed", after: 30, by: "lead" },
    ],
  },
  {
    at: null,
    minutesAgo: 2900,
    category: "other",
    severity: "low",
    title: "Wrong name on two place cards",
    status: "closed",
    holder: { who: "creative" },
    lines: [
      { kind: "reported", after: 0, by: "creative" },
      { kind: "fixed", after: 15, by: "creative", text: "Printed again" },
      { kind: "closed", after: 90, by: "lead" },
    ],
  },
];

/** What is stored of one, told at this moment. */
function stored(told: Told, functionId: string | null, people: Readonly<Record<Who, string>>) {
  const { at: _, minutesAgo, holder, nextCheckIn, lines, ...said } = told;
  const moment = (after: number) => new Date(Date.now() + (after - minutesAgo) * MINUTE_MS);
  const lineOf = (kind: Line["kind"]) => lines.find((line) => line.kind === kind);
  const [reported, fixed, closed] = [lineOf("reported"), lineOf("fixed"), lineOf("closed")];
  return {
    ...said,
    functionId,
    reportedByUserId: people[reported?.by ?? "lead"],
    reportedAt: moment(0),
    openSince: moment(0),
    ...("who" in holder
      ? { assignedUserId: people[holder.who] }
      : { assignedName: holder.name, assignedPhone: holder.phone }),
    nextCheckAt: nextCheckIn === undefined ? null : moment(nextCheckIn),
    ...(fixed && {
      resolvedAt: moment(fixed.after),
      resolvedByUserId: people[fixed.by],
      resolutionNotes: fixed.text ?? null,
    }),
    ...(closed && { closedAt: moment(closed.after) }),
    updates: {
      create: lines.map(({ kind, after, by, to, text }) => ({
        kind,
        happenedAt: moment(after),
        authorUserId: people[by],
        toName: to ?? null,
        body: text ?? null,
      })),
    },
  };
}

/** Seeds them; run after the wedding's functions and its team. */
export async function seedWeddingIncidents(
  prisma: PrismaClient,
  { projectId, leadUserId, staffUserId, vendorsUserId }: SeedWedding,
): Promise<void> {
  if ((await prisma.incident.count({ where: { projectId } })) > 0) return;
  const people = { lead: leadUserId, creative: staffUserId, vendors: vendorsUserId };
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, name: true },
  });
  for (const told of INCIDENTS) {
    const functionId = functions.find(({ name }) => name === told.at)?.id ?? null;
    await prisma.incident.create({ data: { projectId, ...stored(told, functionId, people) } });
  }
}
