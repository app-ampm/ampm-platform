import { GRANTABLE_CAPABILITIES } from "@ampm/policy";
import { describe, expect, it, vi } from "vitest";

import type { Prisma } from "../../generated/prisma/client.js";
import { capabilityRow, capabilityRowIds } from "./capability-rows.js";

const CONFIG = "admin.configurations.update:all";
const TASKS = "tasks.tasks.read:all";

/** A minimal transaction client: the one table, answering every row it is asked for. */
function txClient() {
  const createMany = vi.fn(async () => ({ count: 0 }));
  const findMany = vi.fn(async ({ where }: { where: { capabilityKey: { in: string[] } } }) =>
    where.capabilityKey.in.map((key) => ({ id: `row of ${key}` })),
  );
  const client = { grantableCapability: { createMany, findMany } };
  return { client: client as unknown as Prisma.TransactionClient, createMany, findMany };
}

describe("capabilityRowIds", () => {
  it("adds the rows the table lacks, leaves those it has, and answers one id for each key", async () => {
    const { client, createMany } = txClient();
    expect(await capabilityRowIds(client, [CONFIG, TASKS, CONFIG])).toEqual([
      `row of ${CONFIG}`,
      `row of ${TASKS}`,
    ]);
    expect(createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ capabilityKey: CONFIG }),
        expect.objectContaining({ capabilityKey: TASKS }),
      ],
      skipDuplicates: true,
    });
  });

  it("refuses a key the catalog does not have, before it writes anything", async () => {
    const { client, createMany } = txClient();
    await expect(capabilityRowIds(client, [CONFIG, "made.up.read:all"])).rejects.toThrow(
      '"made.up.read:all" is not in the capability catalog',
    );
    expect(createMany).not.toHaveBeenCalled();
  });

  it("asks the database nothing for a role with no capability", async () => {
    const { client, createMany, findMany } = txClient();
    expect(await capabilityRowIds(client, [])).toEqual([]);
    expect(createMany).not.toHaveBeenCalled();
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe("capabilityRow", () => {
  it("keeps what the catalog says of a capability, its conditions included", () => {
    const conditioned = GRANTABLE_CAPABILITIES.filter(({ conditions }) => conditions.length > 0);
    expect(conditioned.length).toBeGreaterThan(0);
    for (const capability of conditioned) {
      const { id, ...rest } = capability;
      expect(capabilityRow(capability)).toEqual({ capabilityKey: id, ...rest });
    }
  });
});
