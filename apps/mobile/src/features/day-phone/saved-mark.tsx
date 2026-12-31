import { useIsOnline, usePhoneStanding } from "@ampm/api-client";
import { indiaClock } from "@ampm/core";

import { StatusMark } from "@/components/status-mark";

/**
 * Says that nothing of what was pressed here waits any more (ALive, D-413), and when AMPM last answered. Only on a phone
 * that keeps a wedding just now: a browser sends each press at once, and without a signal the strip over the page speaks.
 *
 *   <SavedMark />
 */
export function SavedMark() {
  const isOnline = useIsOnline();
  const standing = usePhoneStanding();
  if (!isOnline || !standing || standing.opens === 0) return null;
  if (standing.waiting.length > 0 || standing.notTaken.length > 0) return null;
  return (
    <StatusMark
      tone="success"
      label={`Saved everywhere at ${indiaClock(standing.heardAt)}`}
      testID="saved-everywhere"
    />
  );
}
