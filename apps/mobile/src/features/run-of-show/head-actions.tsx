import { useRunOfShowLink } from "@ampm/api-client";
import type { FunctionRunOfShow } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

import type { OpenSheet } from "./function-sheet";
import { sheetNews } from "./run-of-show.format";
import type { RunOfShowPermissions } from "./use-run-of-show-permissions";

/** Whether there is something the crew has not been sent. Once it has begun everybody reads the one sheet. */
export const isToSend = (entry: FunctionRunOfShow): boolean =>
  sheetNews(entry).canSend && !entry.isLive;

/** The sheet on paper: a file made for each press, opened in a new tab. */
function PrintButton({
  projectId,
  functionId,
}: Readonly<Record<"projectId" | "functionId", string>>) {
  const link = useRunOfShowLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(functionId, callbacks));
  return (
    <Button
      variant="link"
      className="min-w-touch"
      loading={link.isPending}
      onPress={open}
      testID="run-of-show-print"
    >
      Print
    </Button>
  );
}

export interface HeadActionsProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly open: (sheet: OpenSheet) => void;
  /** Under the sheet of a function that goes on, on a phone. */
  readonly isLow?: boolean | undefined;
}

/**
 * What can be done with the sheet that shows: a moment more, the sheet on paper, and its next version to the crew.
 *
 *   <WeddingHead wedding={wedding} section="run-of-show" actions={<HeadActions {...{ projectId, entry, may, open }} />} />
 */
export function HeadActions({ projectId, entry, may, open, isLow = false }: HeadActionsProps) {
  const { function: fn, cues, sent } = entry;
  const hasPaper = (cues ?? sent?.cues ?? []).length > 0;
  const print = hasPaper ? <PrintButton projectId={projectId} functionId={fn.id} /> : null;
  return (
    <>
      {isLow ? null : print}
      {may.canWrite ? (
        <Button
          variant="secondary"
          size={isLow ? "lg" : "md"}
          onPress={() => open({ sheet: "cue", target: { function: fn, cue: "new" } })}
          testID="cue-add"
        >
          Add a moment
        </Button>
      ) : null}
      {may.canWrite && isToSend(entry) ? (
        <Button
          onPress={() => open({ sheet: "send", target: entry })}
          testID="run-of-show-to-crew"
        >{`Send version ${sheetNews(entry).next} to the crew`}</Button>
      ) : null}
      {isLow ? print : null}
    </>
  );
}
