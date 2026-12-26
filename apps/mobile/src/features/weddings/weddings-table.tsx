import { View } from "react-native";

import type { WeddingProjectSummary } from "@ampm/core";
import {
  DataTable,
  PhotoPlaceholder,
  Row,
  sceneFor,
  Stack,
  Text,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { areDatesOpen } from "./dates-open";
import {
  changesMark,
  startsIn,
  weddingRowSummary,
  weddingStatus,
  whenAndWhere,
} from "./weddings.format";

interface CellProps {
  readonly wedding: WeddingProjectSummary;
}

/** The place's drawing, whose wedding it is, and when and where. */
function WeddingCell({ wedding }: CellProps) {
  return (
    <Row gap={3.5}>
      <PhotoPlaceholder
        scene={sceneFor(wedding.destination?.name)}
        className="h-11.5 w-14 shrink-0 rounded-lg"
      />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={1}>
          {wedding.name}
        </Text>
        <Text tone="muted" numberOfLines={1} className="text-md">
          {whenAndWhere(wedding, new Date())}
        </Text>
      </View>
    </Row>
  );
}

function StartsCell({ wedding }: CellProps) {
  return (
    <Stack>
      <Text className="tabular-nums">{startsIn(wedding, new Date())}</Text>
      {areDatesOpen(wedding) ? (
        <Text tone="muted" className="text-sm">
          Dates not fixed
        </Text>
      ) : null}
    </Stack>
  );
}

function StatusCell({ wedding }: CellProps) {
  const { label, tone } = weddingStatus(wedding.status);
  const changes = changesMark(wedding);
  return (
    <Stack gap={1} align="start">
      <StatusMark label={label} tone={tone} />
      {changes ? (
        <Text weight="bold" className="text-sm text-alert">
          {changes}
        </Text>
      ) : null}
    </Stack>
  );
}

// The widths add up to 600, inside the card at 768 beside the folded menu; all but the status share the
// spare width, so a name keeps to one line on a computer.
const COLUMNS: DataTableColumn<WeddingProjectSummary>[] = [
  {
    key: "wedding",
    header: "Wedding",
    width: 230,
    grow: true,
    render: (wedding) => <WeddingCell wedding={wedding} />,
  },
  {
    key: "starts",
    header: "Starts",
    width: 120,
    grow: true,
    render: (wedding) => <StartsCell wedding={wedding} />,
  },
  {
    key: "status",
    header: "Where it stands",
    width: 140,
    render: (wedding) => <StatusCell wedding={wedding} />,
  },
  {
    key: "lead",
    header: "Run by",
    width: 110,
    grow: true,
    render: (wedding) => <Text numberOfLines={2}>{wedding.projectLead.name}</Text>,
  },
];

export interface WeddingsTableProps {
  /** The loaded weddings, the nearest first. */
  readonly weddings: readonly WeddingProjectSummary[];
  readonly linkTo: (projectId: string) => PageLink;
}

/**
 * The weddings as a table, from 768 (Admin-Weddings): the place's drawing with whose
 * wedding it is, how far off it is, where it stands with any large change still to look at, and who runs it. A
 * row opens the wedding.
 */
export function WeddingsTable({ weddings, linkTo }: WeddingsTableProps) {
  return (
    <TablePanel testID="weddings-table">
      <DataTable
        columns={COLUMNS}
        rows={weddings}
        keyExtractor={(wedding) => wedding.id}
        rowLink={(wedding) => linkTo(wedding.id)}
        rowAccessibilityLabel={(wedding) => weddingRowSummary(wedding, new Date())}
      />
    </TablePanel>
  );
}
