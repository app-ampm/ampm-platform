import { relative, resolve } from "node:path";

import type { EnvFields } from "./env.fields.js";

type StoreFields = Pick<
  EnvFields,
  | "RESTRICTED_STORE_DIR"
  | "RESTRICTED_STORE_KEY"
  | "STORAGE_LOCAL_DIR"
  | "AUTH_ENCRYPTION_KEY"
  | "AUTH_ENCRYPTION_KEYS_BEFORE"
>;

/** Whether one folder is the other, or inside it. */
function isWithin(folder: string, parent: string): boolean {
  const path = relative(resolve(parent), resolve(folder));
  return path === "" || (!path.startsWith("..") && !path.startsWith("/"));
}

/**
 * The restricted store of identity documents (D-392): its folder and its key come together, the folder is apart from the
 * ordinary files, whose nightly snapshots would else keep a document after it was deleted, and the key is not the one
 * that seals the staff's authenticators (security.md, one key for each).
 */
export function restrictedStoreIssues(value: StoreFields): { path: string[]; message: string }[] {
  const { RESTRICTED_STORE_DIR: dir, RESTRICTED_STORE_KEY: key } = value;
  if (!dir && !key) return [];
  if (!dir || !key) {
    const path = [dir ? "RESTRICTED_STORE_KEY" : "RESTRICTED_STORE_DIR"];
    return [{ path, message: "RESTRICTED_STORE_DIR and RESTRICTED_STORE_KEY are set together" }];
  }
  const isApart =
    !isWithin(dir, value.STORAGE_LOCAL_DIR) && !isWithin(value.STORAGE_LOCAL_DIR, dir);
  const encryptionKeys = value.AUTH_ENCRYPTION_KEYS_BEFORE.map((one) => one.key);
  if (value.AUTH_ENCRYPTION_KEY) encryptionKeys.push(value.AUTH_ENCRYPTION_KEY);
  return [
    ...(isApart
      ? []
      : [
          {
            path: ["RESTRICTED_STORE_DIR"],
            message: "must be a folder apart from STORAGE_LOCAL_DIR, neither inside the other",
          },
        ]),
    ...(encryptionKeys.includes(key)
      ? [
          {
            path: ["RESTRICTED_STORE_KEY"],
            message: "must be a key of its own, never AUTH_ENCRYPTION_KEY",
          },
        ]
      : []),
  ];
}
