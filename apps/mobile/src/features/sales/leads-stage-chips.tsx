import type { LeadStatus } from "@ampm/core";
import { FilterChip, ScrollRow } from "@ampm/ui";

import type { StageCount } from "./lead-stage";
import { statusLabel } from "./sales.format";

export interface LeadsStageChipsProps {
  /** The stages that hold leads, in order. */
  readonly stages: readonly StageCount[];
  /** Whether more leads wait unloaded, so that a stage may hold more: its count then has a "+". */
  readonly isPartial?: boolean | undefined;
  readonly selected: LeadStatus | undefined;
  readonly onSelect: (status: LeadStatus) => void;
  /** Adds "Everyone" before the stages, on while none is chosen. */
  readonly onEveryone?: (() => void) | undefined;
}

const leadCount = (count: number): string => (count === 1 ? "1 lead" : `${count} leads`);

/**
 * A phone's way through the stages (AmLeads): a chip for each that holds leads, with how many. More than fit scroll
 * sideways, with an arrow where some are hidden.
 *
 *   <LeadsStageChips stages={stages} selected="demo_offered" onSelect={setStage} onEveryone={showAll} />
 */
export function LeadsStageChips({
  stages,
  isPartial = false,
  selected,
  onSelect,
  onEveryone,
}: LeadsStageChipsProps) {
  return (
    <ScrollRow bleeds accessibilityLabel="Stages" testID="leads-stages">
      {onEveryone ? (
        <FilterChip
          label="Everyone"
          selected={selected === undefined}
          onPress={onEveryone}
          testID="leads-every-stage"
        />
      ) : null}
      {stages.map(({ status, count }) => (
        <FilterChip
          key={status}
          label={isPartial ? `${statusLabel(status)} ${count}+` : statusLabel(status)}
          count={isPartial ? undefined : count}
          selected={status === selected}
          onPress={() => onSelect(status)}
          accessibilityLabel={`${statusLabel(status)}, ${isPartial ? "at least " : ""}${leadCount(count)}`}
          testID={`leads-stage-${status}`}
        />
      ))}
    </ScrollRow>
  );
}
