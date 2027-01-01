import type { ReactNode } from "react";

import { FilterChip, ScrollRow } from "@ampm/ui";

export interface FunctionChip {
  readonly id: string;
  readonly name: string;
  /** How many of what the page lists it has. */
  readonly count?: number | undefined;
  /** Whether something there waits for somebody. */
  readonly isWaiting?: boolean | undefined;
}

export interface FunctionChipsProps {
  readonly functions: readonly FunctionChip[];
  readonly shownId: string | null;
  readonly onShow: (functionId: string) => void;
  /** Before them: "All days". */
  readonly children?: ReactNode;
  readonly testID: string;
}

/**
 * Which of the wedding's functions a page of its day shows (ARoster's chips), one at a time. Nothing to choose, no
 * chips.
 *
 *   <FunctionChips functions={functions} shownId={shownId} onShow={setShownId} testID="production-functions" />
 */
export function FunctionChips(props: FunctionChipsProps) {
  const { functions, shownId, onShow, children, testID } = props;
  if (functions.length < 2) return null;
  return (
    <ScrollRow bleeds contentClassName="gap-2" accessibilityLabel="Functions" testID={testID}>
      {children}
      {functions.map(({ id, name, count, isWaiting = false }) => (
        <FilterChip
          key={id}
          label={name}
          count={count}
          icon={isWaiting ? "alert-circle" : undefined}
          selected={id === shownId}
          onPress={() => onShow(id)}
          testID={`${testID}-${id}`}
        />
      ))}
    </ScrollRow>
  );
}
