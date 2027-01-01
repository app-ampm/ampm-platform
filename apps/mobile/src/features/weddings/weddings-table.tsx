import { formatDayRange, type WeddingProjectSummary } from "@ampm/core";
import { DataTable, Stack, Text, useLayoutAt, type DataTableColumn, type PageLink } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { areDatesOpen } from "./dates-open";
import { changesMark, startsIn, weddingRowSummary, weddingStatus } from "./weddings.format";

interface CellProps {
  readonly wedding: WeddingProjectSummary;
}

/** Its days, and under them how far off they are, or that they may still move. */
function DaysCell({ wedding }: CellProps) {
  const { dateFrom, dateTo } = wedding;
  const starts = startsIn(wedding, new Date());
  return (
    <Stack>
      <Text className="text-md tabular-nums">{formatDayRange(dateFrom, dateTo)}</Text>
      <Text tone="muted" className="text-sm">
        {areDatesOpen(wedding) ? `${starts}, not fixed yet` : starts}
      </Text>
    </Stack>
  );
}

/** Where it stands, and in gold the large changes somebody has still to look at. */
function StatusCell({ wedding }: CellProps) {
  const { label, tone } = weddingStatus(wedding.status);
  const changes = changesMark(wedding);
  return (
    <Stack gap={1} align="start">
      <StatusMark label={label} tone={tone} />
      {changes ? <StatusMark label={changes} tone="danger" /> : null}
    </Stack>
  );
}

// The widths add up to 600, inside the page at 768 beside the folded menu; the name takes the spare width.
const COLUMNS: readonly DataTableColumn<WeddingProjectSummary>[] = [
  {
    key: "wedding",
    header: "Wedding",
    width: 120,
    grow: true,
    render: ({ name }) => (
      <Text weight="semibold" tone="primary" className="text-md">
        {name}
      </Text>
    ),
  },
  {
    key: "days",
    header: "Days",
    width: 130,
    render: (wedding) => <DaysCell wedding={wedding} />,
  },
  {
    key: "where",
    header: "Where",
    width: 120,
    render: (wedding) => (
      <Text className="text-md">{wedding.destination?.name ?? "Not chosen yet"}</Text>
    ),
  },
  {
    key: "lead",
    header: "Run by",
    width: 95,
    render: ({ projectLead }) => <Text className="text-md">{projectLead.name}</Text>,
  },
  {
    key: "status",
    header: "How it’s going",
    width: 125,
    render: (wedding) => <StatusCell wedding={wedding} />,
  },
];

/** From 1280 the columns stand further apart (AWedList), so the names are not alone at the far left. */
const ROOMY: Readonly<Record<string, number>> = { days: 225, where: 260, lead: 160, status: 200 };
const ROOMY_COLUMNS = COLUMNS.map((column) => ({
  ...column,
  width: ROOMY[column.key] ?? column.width,
}));

export interface WeddingsTableProps {
  /** The loaded weddings, the nearest first. */
  readonly weddings: readonly WeddingProjectSummary[];
  readonly linkTo: (projectId: string) => PageLink;
}

/**
 * The weddings as a table, a block each on a phone (AWedList): whose it is, its days and how far off they are, where,
 * who runs it and how it is going, with any large change still to look at. A row opens the wedding.
 *
 *   <WeddingsTable weddings={weddings.items} linkTo={linkTo} />
 */
export function WeddingsTable({ weddings, linkTo }: WeddingsTableProps) {
  const isRoomy = useLayoutAt("xl");
  return (
    <TablePanel testID="weddings-table">
      <DataTable
        columns={isRoomy ? ROOMY_COLUMNS : COLUMNS}
        rows={weddings}
        keyExtractor={({ id }) => id}
        rowLink={({ id }) => linkTo(id)}
        rowAccessibilityLabel={(wedding) => weddingRowSummary(wedding, new Date())}
      />
    </TablePanel>
  );
}
