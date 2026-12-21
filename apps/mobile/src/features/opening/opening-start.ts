import Storage from "expo-sqlite/kv-store";

import { FULL, SHORT, type Timeline } from "./timeline";

const KEY = "opening.day";

/**
 * Whether this is the first time the app opens today, remembering that it did. Read before the first
 * frame, so it has to be synchronous; if the phone can't store it, the answer is no.
 */
function isFirstToday(now: Date): boolean {
  const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  try {
    if (Storage.getItemSync(KEY) === today) return false;
    Storage.setItemSync(KEY, today);
    return true;
  } catch {
    return false;
  }
}

/** Once for each start of the app: a layout that mounts again (a crash screen's "Try again") doesn't replay it. */
let played = false;

/**
 * Which opening to play now, if any. The first of the day plays in full and the rest are short, so a
 * coordinator who opens the app twenty times isn't kept waiting. With Reduce Motion on there is none, and
 * the day's full one is kept for later.
 */
export function openingForThisStart(reduceMotion: boolean, now = new Date()): Timeline | null {
  if (played || reduceMotion) return null;
  played = true;
  return isFirstToday(now) ? FULL : SHORT;
}
