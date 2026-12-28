import type { IconName } from "@ampm/ui";

import type { System } from "./systems";

/** One thing the Super Admin should know of: what is the matter, what that means, and where it is settled. */
export interface AttentionItem {
  readonly key: string;
  readonly icon: IconName;
  readonly title: string;
  readonly detail: string;
  /** Where it is settled. */
  readonly to: System | "keys";
  /** It passes by itself, so there is nothing to do but to know of it. */
  readonly isPassing?: boolean | undefined;
}

export type Found = AttentionItem | null;
