import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Two stores of a suite's own, in folders that go with it. */
export interface TestStores {
  /** Every file in the restricted store, and every one in the ordinary store, by its path. */
  files(): Promise<{ readonly restricted: string[]; readonly ordinary: string[] }>;
  close(): Promise<void>;
}

async function filesIn(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((e) => join(e.parentPath, e.name));
}

/**
 * Sets up a restricted store for identity documents (D-392) beside an ordinary one, before the app that a suite starts
 * reads its settings.
 *
 * @example
 * const stores = await setUpStores();
 * const on = await startReplies("E2E-Identity");
 */
export async function setUpStores(): Promise<TestStores> {
  const restricted = await mkdtemp(join(tmpdir(), "ampm-restricted-"));
  const ordinary = await mkdtemp(join(tmpdir(), "ampm-ordinary-"));
  process.env["STORAGE_LOCAL_DIR"] = ordinary;
  process.env["RESTRICTED_STORE_DIR"] = restricted;
  process.env["RESTRICTED_STORE_KEY"] = Buffer.alloc(32, 5).toString("base64");
  return {
    files: async () => ({
      restricted: await filesIn(restricted),
      ordinary: await filesIn(ordinary),
    }),
    close: async () => {
      delete process.env["RESTRICTED_STORE_DIR"];
      delete process.env["RESTRICTED_STORE_KEY"];
      await rm(restricted, { recursive: true, force: true });
      await rm(ordinary, { recursive: true, force: true });
    },
  };
}
