import type { ReconciliationItemStatus } from "@ampm/core";
import { Select, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";

import { KIND_OPTIONS, STATUS_OPTIONS, type KindFilter } from "./reconciliation.format";

export interface ReconciliationAsk {
  readonly status: ReconciliationItemStatus;
  readonly kind: KindFilter;
}

/** What the page opens with: everything that still needs a look. */
export const TO_LOOK_AT: ReconciliationAsk = { status: "open", kind: "all" };

export interface ReconciliationFiltersProps {
  readonly value: ReconciliationAsk;
  readonly onChange: (next: ReconciliationAsk) => void;
}

/**
 * Which payments to show: still to look at or done with, and what is wrong with them. One row at a desk, and on a phone
 * a row that moves sideways.
 *
 *   <ReconciliationFilters value={ask} onChange={setAsk} />
 */
export function ReconciliationFilters({ value, onChange }: ReconciliationFiltersProps) {
  const isWide = useLayoutAt("md");
  return (
    <ListTools isRolling={!isWide}>
      <Select
        look="pill"
        label="Show"
        value={value.status}
        isOn={value.status !== TO_LOOK_AT.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ ...value, status })}
        testID="recon-status"
      />
      <Select
        look="pill"
        label="What’s wrong"
        value={value.kind}
        isOn={value.kind !== TO_LOOK_AT.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => onChange({ ...value, kind })}
        testID="recon-kind"
      />
    </ListTools>
  );
}
