/*
 * What Rhea's photographer brings, and the contract AMPM is writing with them (module H, D-335): one thing that has
 * come and waits to be looked at, one under way and two to come. The contract isn't signed, since a signed one has a
 * paper in the store. Synthetic throughout (data.md). Made once, for a vendor that brings nothing yet, so re-seeding
 * never undoes what was done with it since.
 */
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import type { SeedWedding } from "./seed-wedding.js";

const VENDOR = "Monsoon Frames";

type SeedDeliverable = Pick<
  Prisma.VendorDeliverableUncheckedCreateInput,
  "title" | "status" | "notes" | "dueDate" | "deliveredAt"
> & {
  /** The kind of function it is for; none in particular when absent. */
  readonly on?: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number): Date => new Date(Date.now() + days * DAY_MS);

const BROUGHT: readonly SeedDeliverable[] = [
  {
    title: "The list of family portraits",
    status: "delivered",
    dueDate: inDays(-4),
    deliveredAt: inDays(-5),
    notes: "They sent it as a sheet, table by table.",
  },
  {
    title: "A plan of who stands where",
    status: "in_progress",
    dueDate: inDays(-1),
    on: "wedding",
  },
  { title: "Twenty photographs the same night", status: "pending", on: "sangeet" },
  { title: "The album", status: "pending", notes: "Six weeks after the wedding." },
];

/** Seeds them; run after the wedding's vendors and its contracts. */
export async function seedWeddingVendorDelivery(
  prisma: PrismaClient,
  { projectId, leadUserId }: SeedWedding,
): Promise<void> {
  const hired = await prisma.vendorAssignment.findFirst({
    where: { projectId, vendor: { name: VENDOR }, status: "selected", deletedAt: null },
    select: { id: true },
  });
  if (!hired) return;
  const vendorAssignmentId = hired.id;
  if ((await prisma.vendorDeliverable.count({ where: { vendorAssignmentId } })) > 0) return;
  await prisma.contract.updateMany({
    where: { projectId, vendorName: VENDOR, vendorAssignmentId: null, deletedAt: null },
    data: { vendorAssignmentId },
  });
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, functionType: { select: { typeKey: true } } },
  });
  const functionIds = new Map(functions.map((fn) => [fn.functionType.typeKey, fn.id]));
  for (const { on, deliveredAt, ...brought } of BROUGHT) {
    await prisma.vendorDeliverable.create({
      data: {
        ...brought,
        projectId,
        vendorAssignmentId,
        functionId: (on && functionIds.get(on)) ?? null,
        createdBy: leadUserId,
        ...(deliveredAt && { deliveredAt, deliveredBy: leadUserId }),
      },
    });
  }
}
