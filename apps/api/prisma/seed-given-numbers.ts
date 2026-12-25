/*
 * The numbers the hotel was told for Rhea's wedding (module L, D-381): the dinner after the pheras twice, the last time
 * before a few more said they come, and the haldi brunch once. Made once, so re-seeding never adds to them.
 */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import { toStored } from "../src/modules/menus/numbers/given-numbers.view.js";
import { ago } from "./seed-shown-versions.js";
import type { SeedWedding } from "./seed-wedding.js";

const TOLD = [
  { on: "ceremony", days: 12, veg: 9, nonVeg: 0, jain: 0, children: 1 },
  { on: "ceremony", days: 3, veg: 6, nonVeg: 2, jain: 1, children: 1 },
  { on: "haldi", days: 3, veg: 7, nonVeg: 2, jain: 1, children: 2 },
] as const;

/** Seeds them; run after the wedding's functions. */
export async function seedGivenNumbers(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  const { projectId, leadUserId: givenBy } = wedding;
  if ((await prisma.menuHeadcount.count({ where: { projectId } })) > 0) return;
  const functions = await prisma.weddingFunction.findMany({
    where: { projectId, deletedAt: null },
    select: { id: true, functionType: { select: { typeKey: true } } },
  });
  const data = TOLD.flatMap(({ on, days, veg, nonVeg, jain, children }) => {
    const functionId = functions.find(({ functionType }) => functionType.typeKey === on)?.id;
    if (!functionId) return [];
    const diets = [
      { diet: "veg", guests: veg } as const,
      { diet: "non_veg", guests: nonVeg } as const,
      { diet: "jain", guests: jain } as const,
    ];
    const plates = toStored({ diets, children, infants: 0 });
    const told = { givenTo: "The hotel, banquets", givenAt: ago(days), givenBy };
    return [{ projectId, functionId, ...plates, ...told, createdBy: givenBy }];
  });
  await prisma.menuHeadcount.createMany({ data });
}
