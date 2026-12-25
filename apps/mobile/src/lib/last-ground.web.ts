import type { Ground } from "@ampm/ui";

const KEY = "ampm.ground";

/**
 * What the person signed in on this device had their pages on last time, for the first moment of a visit, before
 * `/me` answers: the team's pages open light at once instead of turning light (D-352).
 */
export function readLastGround(): Ground {
  try {
    return globalThis.localStorage.getItem(KEY) === "day" ? "day" : "night";
  } catch {
    return "night";
  }
}

/** Notes it; nothing is kept of the night, which is everybody's. */
export function keepLastGround(ground: Ground): void {
  try {
    if (ground === "day") globalThis.localStorage.setItem(KEY, ground);
    else globalThis.localStorage.removeItem(KEY);
  } catch {
    // Not kept: the next visit waits for the answer, as this one did.
  }
}
