import { useBudgetLineCosts } from "@ampm/api-client";
import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";

import { BudgetLineSheet } from "./budget-line-sheet";
import type { LineVerb } from "./budget-line.format";
import { CorrectAmountSheet } from "./correct-amount-sheet";
import { LineVerbSheet } from "./line-verb-sheet";
import { LinesSheet, type LinesAct } from "./lines-sheet";
import type { LineRights } from "./use-budget-permissions";

/** What one of the page's buttons opens. */
export type LineAsking = "edit" | "correct" | LinesAct | LineVerb;

export interface LineSheetsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
  readonly rights: LineRights;
  /** Null while nothing is open. */
  readonly asking: LineAsking | null;
  readonly onClose: () => void;
}

const isAct = (asking: LineAsking | null): asking is LinesAct =>
  asking === "ask" || asking === "show";

const isVerb = (asking: LineAsking | null): asking is LineVerb =>
  asking === "take_back" || asking === "hide" || asking === "remove";

/** Everything the page of a line opens over itself, one at a time. */
export function LineSheets({ wedding, line, rights, asking, onClose }: LineSheetsProps) {
  const projectId = wedding.id;
  const costs = useBudgetLineCosts(projectId, line.id, { enabled: rights.readsCost });
  // The form waits for the cost, so it never fills in behind what someone is typing.
  const isKnown = !rights.readsCost || !costs.isPending;
  return (
    <>
      <BudgetLineSheet
        wedding={wedding}
        line={costs.data ?? line}
        open={asking === "edit" && isKnown}
        onClose={onClose}
      />
      <LinesSheet
        projectId={projectId}
        act={isAct(asking) ? asking : null}
        lines={[line]}
        onClose={onClose}
      />
      <CorrectAmountSheet
        projectId={projectId}
        line={line}
        open={asking === "correct"}
        onClose={onClose}
      />
      <LineVerbSheet
        projectId={projectId}
        line={line}
        verb={isVerb(asking) ? asking : null}
        onClose={onClose}
      />
    </>
  );
}
