import type { Audience } from "@/navigation/routes";

const KEY = "ampm.side";

/**
 * Which side this browser's last visitor was on, so that opening the app's front door again fetches the right home at
 * once. A guess about files only: who a person is, and what they may see, comes from the server. No storage (private
 * mode) means no guess.
 */
export function readLastSide(): Audience | undefined {
  try {
    const kept = globalThis.localStorage.getItem(KEY);
    return kept === "staff" || kept === "client" ? kept : undefined;
  } catch {
    return undefined;
  }
}

export function keepLastSide(side: Audience): void {
  try {
    globalThis.localStorage.setItem(KEY, side);
  } catch {
    // Not kept: the next visit asks first, as this one did.
  }
}
