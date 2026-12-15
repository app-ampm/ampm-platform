import { useState } from "react";

/**
 * Runs `reset` whenever a sheet goes from closed to open, so each opening starts clean — the note or reason
 * blank, no error — without an effect. Shared by the review sheets (request-changes, reject).
 *
 * @example
 * useResetOnOpen(open, () => {
 *   setNote("");
 *   setError(undefined);
 * });
 */
export function useResetOnOpen(open: boolean, reset: () => void): void {
  const [seededOpen, setSeededOpen] = useState(open);
  if (open !== seededOpen) {
    setSeededOpen(open);
    if (open) reset();
  }
}
