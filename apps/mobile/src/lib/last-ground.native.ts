import * as SecureStore from "expo-secure-store";

import type { Ground } from "@ampm/ui";

const KEY = "ampm.ground";

let last: Ground | undefined;

/** As in a browser (last-ground.web.ts), from the store that holds the session; read once, then from memory. */
export function readLastGround(): Ground {
  if (last === undefined) {
    try {
      last = SecureStore.getItem(KEY) === "day" ? "day" : "night";
    } catch {
      last = "night";
    }
  }
  return last;
}

export function keepLastGround(ground: Ground): void {
  if (readLastGround() === ground) return;
  last = ground;
  const write =
    ground === "day" ? SecureStore.setItemAsync(KEY, ground) : SecureStore.deleteItemAsync(KEY);
  void write.catch(() => undefined);
}
