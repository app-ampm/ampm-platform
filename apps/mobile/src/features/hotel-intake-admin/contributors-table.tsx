import { use } from "react";
import { View } from "react-native";

import type { HotelIntakeContributor } from "@ampm/core";
import { DataTable, StatusChip, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TeamLookContext } from "@/navigation/team-look";

import { TableCard } from "../admin/table-card";

import {
  contributorName,
  contributorState,
  contributorStateLabel,
  contributorStateTone,
  contributorSummary,
  requestName,
  type ContributorState,
} from "./contributors.format";
import { ContributorsPhoneList } from "./contributors-phone-list";

interface TwoLinesProps {
  readonly first: string;
  readonly second: string;
}

function TwoLines({ first, second }: TwoLinesProps) {
  return (
    <View className="min-w-0">
      <Text weight="extrabold" numberOfLines={2}>
        {first}
      </Text>
      {second ? (
        <Text tone="muted" className="text-md" numberOfLines={1}>
          {second}
        </Text>
      ) : null}
    </View>
  );
}

/** Where they stand: words on the page in the team's new look, a chip on the card before it. */
function Standing({ state }: { readonly state: ContributorState }) {
  const isNewLook = use(TeamLookContext) !== null;
  const mark = { label: contributorStateLabel(state), tone: contributorStateTone(state) };
  return isNewLook ? <StatusMark {...mark} /> : <StatusChip {...mark} size="sm" icon={null} />;
}

// The widths add up to 600, inside the card at 768 beside the folded menu, with room for the longest state.
function columnsAt(isDesktop: boolean): DataTableColumn<HotelIntakeContributor>[] {
  return [
    {
      key: "name",
      header: "Name",
      width: isDesktop ? 220 : 130,
      grow: true,
      render: (row) => <TwoLines first={contributorName(row)} second={row.designation} />,
    },
    {
      key: "hotel",
      header: "Hotel",
      width: isDesktop ? 240 : 140,
      grow: true,
      render: (row) => <TwoLines first={row.hotelName} second={requestName(row)} />,
    },
    {
      key: "mobile",
      header: "Mobile",
      width: isDesktop ? 180 : 156,
      render: (row) => <Text className="tabular-nums">{row.phone || "—"}</Text>,
    },
    {
      key: "state",
      header: "Now",
      width: 174,
      render: (row) => <Standing state={contributorState(row)} />,
    },
  ];
}

export interface ContributorsTableProps {
  readonly rows: readonly HotelIntakeContributor[];
  readonly onOpen: (contributor: HotelIntakeContributor) => void;
}

/**
 * The people a search found, newest first: who, for which hotel and form, their mobile and whether they
 * are still on it or asked to be removed. A row opens what AMPM keeps about them.
 *
 *   <ContributorsTable rows={found.data.items} onOpen={open} />
 */
export function ContributorsTable({ rows, onOpen }: ContributorsTableProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const isWide = useLayoutAt("md");
  const isDesktop = useLayoutAt("lg");
  if (isNewLook && !isWide) return <ContributorsPhoneList rows={rows} onOpen={onOpen} />;
  return (
    <TableCard testID="contributors-table">
      <DataTable
        columns={columnsAt(isDesktop)}
        rows={rows}
        keyExtractor={(row) => row.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={contributorSummary}
      />
    </TableCard>
  );
}
