import { errors } from "@ampm/core";
import { vi, type Mock } from "vitest";

import type { AccessChanges } from "../access-changes.js";

/* What stands in for the code and the notices in the specs of roles and staff users. Test-only. */

/** The refusal of a code that isn't right. */
export const WRONG_CODE = errors.validation([{ path: "code", message: "That code isn’t right" }]);

interface FakeAccessChanges {
  readonly changes: AccessChanges;
  /** Asked for the code: by whom, and what they gave. Any code will do unless a spec says otherwise. */
  readonly confirm: Mock;
  /** The code was used up. */
  readonly spent: Mock;
  readonly superAdminAdded: Mock;
  readonly superAdminSignInChanged: Mock;
}

export function accessChanges(): FakeAccessChanges {
  const spent = vi.fn(async () => undefined);
  const confirm = vi.fn(async () => spent);
  const superAdminAdded = vi.fn(async () => undefined);
  const superAdminSignInChanged = vi.fn(async () => undefined);
  const changes = { confirm, superAdminAdded, superAdminSignInChanged } as unknown as AccessChanges;
  return { changes, confirm, spent, superAdminAdded, superAdminSignInChanged };
}
