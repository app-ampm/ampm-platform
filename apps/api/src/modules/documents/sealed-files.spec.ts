import { describe, expect, it, vi } from "vitest";

import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditService } from "../../policy/audit.service.js";
import type { StorageAdapter } from "../../storage/storage.types.js";
import { SealedFiles } from "./sealed-files.service.js";

const FILE = { id: "d-1", ownerId: "i-1", storageKey: "identity/i-1/a" };
const erasure = { ids: ["d-1"], by: "u-1", at: new Date("2027-02-01T00:00:00Z") };

function setUp(deleteObject: StorageAdapter["deleteObject"] | null) {
  const update = vi.fn(async () => ({}));
  const findMany = vi.fn(async () => [FILE]);
  const tx = { document: { findMany, update } } as unknown as Prisma.TransactionClient;
  const record = vi.fn(async () => undefined);
  const store = deleteObject && ({ deleteObject } as unknown as StorageAdapter);
  const files = new SealedFiles({ record } as unknown as AuditService, store);
  return { files, tx, findMany, record };
}

describe("erasing a sealed file (Q8, Q17, D-394)", () => {
  it("writes each down and takes its bytes away", async () => {
    const deleteObject = vi.fn(async () => undefined);
    const { files, tx, findMany, record } = setUp(deleteObject);
    await files.erase(erasure, tx);
    // Whoever's id is asked for, nothing but an identity document is reached.
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["d-1"] }, documentType: "identity" } }),
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "delete", entityType: "document", entityId: "d-1" }),
      tx,
    );
    expect(deleteObject).toHaveBeenCalledExactlyOnceWith("identity/i-1/a");
  });

  it("fails with the store, so that nothing is said to be gone that is not", async () => {
    const { files, tx } = setUp(async () => Promise.reject(new Error("the disk is away")));
    await expect(files.erase(erasure, tx)).rejects.toThrow("the disk is away");
    const without = setUp(null);
    await expect(without.files.erase(erasure, without.tx)).rejects.toMatchObject({
      code: "unavailable",
    });
  });

  it("needs no store where there is nothing to erase", async () => {
    const { files, tx, findMany } = setUp(null);
    await files.erase({ ...erasure, ids: [] }, tx);
    expect(findMany).not.toHaveBeenCalled();
  });
});
