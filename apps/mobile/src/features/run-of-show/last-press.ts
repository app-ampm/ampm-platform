import type { CueMove, CueShift } from "@ampm/api-client";
import type { Cue, CueStatus } from "@ampm/core";

const MINUTE_MS = 60_000;

/** The last thing somebody pressed on this screen, with the moment as it stood before (D-420). */
export type LastPress =
  | { readonly kind: "moved"; readonly cue: Cue; readonly to: CueStatus }
  | { readonly kind: "shifted"; readonly cue: Cue; readonly minutes: number };

/**
 * Whether the record stands as that press left it. Once somebody else changed it, theirs is not taken back.
 *
 * @example
 * isStillThere(press, cues.find(({ id }) => id === press.cue.id));
 */
export function isStillThere(press: LastPress, now: Cue | undefined): boolean {
  if (!now) return false;
  if (press.kind === "moved") return now.status === press.to;
  const left = Date.parse(press.cue.startsAt) + press.minutes * MINUTE_MS;
  return now.status === "pending" && Date.parse(now.startsAt) === left;
}

/** A moment put where it is to go; one that is skipped says why. */
export const moveTo = (
  { id, version }: Cue,
  status: CueStatus,
  skipReason: string | null = null,
): CueMove => ({ cueId: id, move: { version, status, skipReason } });

/** The times from a moment on, held to when it begins on the screen. */
export const shiftFrom = (functionId: string, cue: Cue, minutes: number): CueShift => ({
  functionId,
  shift: { minutes, fromCueId: cue.id, seen: cue.startsAt },
});

/** What takes it back, as the record stands now: the move there, or the same minutes the other way. */
export function wayBack(press: LastPress, now: Cue, functionId: string): CueMove | CueShift {
  if (press.kind === "shifted") return shiftFrom(functionId, now, -press.minutes);
  const { status, skipReason } = press.cue;
  return moveTo(now, status, status === "skipped" ? skipReason : null);
}
