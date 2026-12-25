import { use } from "react";

import type { ReconciliationItemStatus } from "@ampm/core";
import { FilterChip, Row, ScrollRow, Select, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { TeamLookContext } from "@/navigation/team-look";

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

/** The two picks of the team's new look: one row at a desk, and on a phone a row that moves sideways. */
function Picks({ value, onChange }: ReconciliationFiltersProps) {
  const isWide = useLayoutAt("md");
  const picks = (
    <>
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
    </>
  );
  if (isWide) return <ListTools>{picks}</ListTools>;
  return (
    <ScrollRow bleeds accessibilityLabel="Which payments">
      {picks}
    </ScrollRow>
  );
}

/**
 * Which payments to show: still to look at or done with, and what is wrong with them.
 *
 *   <ReconciliationFilters value={ask} onChange={setAsk} />
 */
export function ReconciliationFilters({ value, onChange }: ReconciliationFiltersProps) {
  const isNewLook = use(TeamLookContext) !== null;
  if (isNewLook) return <Picks value={value} onChange={onChange} />;
  return (
    <Row gap={3} align="end" justify="between" wrap>
      <Row gap={2} wrap testID="recon-status">
        {STATUS_OPTIONS.map(({ value: status, label }) => (
          <FilterChip
            key={status}
            label={label}
            selected={value.status === status}
            onPress={() => onChange({ ...value, status })}
            testID={`recon-status-${status}`}
          />
        ))}
      </Row>
      <Select
        label="What’s wrong"
        value={value.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => onChange({ ...value, kind })}
        className="w-full md:w-56"
        testID="recon-kind"
      />
    </Row>
  );
}
