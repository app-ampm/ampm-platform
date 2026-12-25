import { Icon } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";

import {
  contributorName,
  contributorState,
  contributorStateLabel,
  contributorStateTone,
  contributorSummary,
} from "./contributors.format";
import type { ContributorsTableProps } from "./contributors-table";

/**
 * The people a search found, on a phone in the team's new look: who, for which hotel, and whether they are still on
 * its form. A row opens what AMPM keeps about them.
 *
 *   <ContributorsPhoneList rows={found.data.items} onOpen={open} />
 */
export function ContributorsPhoneList({ rows, onOpen }: ContributorsTableProps) {
  return (
    <RowList>
      {rows.map((row, index) => {
        const state = contributorState(row);
        return (
          <PhoneRow
            key={row.id}
            title={contributorName(row)}
            detail={[row.designation, row.hotelName].filter(Boolean).join(", ")}
            standing={contributorStateLabel(state)}
            isAlert={contributorStateTone(state) === "danger"}
            trailing={<Icon name="chevron-right" size="sm" tone="muted" />}
            press={{ onPress: () => onOpen(row) }}
            label={contributorSummary(row)}
            isFirst={index === 0}
            testID={`contributor-row-${row.id}`}
          />
        );
      })}
    </RowList>
  );
}
