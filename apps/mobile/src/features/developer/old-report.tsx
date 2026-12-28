import type { UpdatesBoard } from "@ampm/core";
import { Callout } from "@ampm/ui";

import { whenIn } from "./updates.words";

export interface OldReportProps {
  readonly board: UpdatesBoard;
  readonly now: Date;
}

/** Over what the server last said, once it has gone silent: that is how things were, and nobody knows how they are. */
export function OldReport({ board, now }: OldReportProps) {
  const { isHelperHere, report, reportedAt } = board;
  if (isHelperHere || !report || !reportedAt) return null;
  return (
    <Callout kind="warning" title="The server has gone silent" testID="developer-old-report">
      {`This is how things were ${whenIn(reportedAt, now)}. How they are now isn’t known.`}
    </Callout>
  );
}
