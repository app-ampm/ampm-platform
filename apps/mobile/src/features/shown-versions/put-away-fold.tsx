import type { ReactNode } from "react";

import { Fold } from "@/components/fold";

export interface PutAwayFoldProps {
  readonly count: number;
  /** Those put away, drawn once somebody asks for them. */
  readonly children: ReactNode;
}

/**
 * Those put away, out of the way until somebody asks for them; nothing while there are none.
 *
 *   <PutAwayFold count={away.length}><Cards designs={away} /></PutAwayFold>
 */
export function PutAwayFold({ count, children }: PutAwayFoldProps) {
  if (count === 0) return null;
  return (
    <Fold label={count === 1 ? "One put away" : `${count} put away`} testID="put-away">
      {children}
    </Fold>
  );
}
