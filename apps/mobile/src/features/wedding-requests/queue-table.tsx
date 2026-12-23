import { View } from "react-native";

import type { StaffClientRequest } from "@ampm/core";
import { DataTable, StatusChip, Text, type DataTableColumn, type PressTarget } from "@ampm/ui";

import { TableCard } from "@/features/hotels-admin/table-card";

import {
  holderWords,
  requestLineFor,
  requestSpoken,
  teamRequestChip,
  type LineOptions,
} from "./queue.format";
import { TakeRequestButton } from "./take-request-button";

export interface QueueListProps {
  readonly requests: readonly StaffClientRequest[];
  /** What a press on one does: it opens its page, or shows it beside the list. */
  readonly pressOf: (request: StaffClientRequest) => PressTarget;
  readonly showsWedding: boolean;
  readonly readerId: string | undefined;
}

export interface QueueTableProps extends QueueListProps {
  /** The one shown beside the list. */
  readonly chosenId: string | undefined;
  /** Whether they take requests on, so a new one can be taken from its row. */
  readonly takesThemOn: boolean;
  readonly onTaken: (requestId: string) => void;
}

const canBeTaken = ({ status }: StaffClientRequest): boolean => status === "submitted";

type ColumnOptions = LineOptions & Pick<QueueTableProps, "readerId" | "takesThemOn" | "onTaken">;

const nameColumn = (options: LineOptions): DataTableColumn<StaffClientRequest> => ({
  key: "request",
  header: "Request",
  width: 180,
  grow: true,
  render: (request) => (
    <View className="gap-0.5">
      <Text weight="extrabold" numberOfLines={2}>
        {request.title}
      </Text>
      <Text tone="muted" numberOfLines={2} className="text-md">
        {requestLineFor(request, options)}
      </Text>
    </View>
  ),
});

/** 470 in all, which fits beside the open request at 1024. */
const columnsFor = (options: ColumnOptions): DataTableColumn<StaffClientRequest>[] => [
  nameColumn(options),
  {
    key: "status",
    header: "Status",
    width: 160,
    render: ({ status }) => <StatusChip {...teamRequestChip(status)} size="sm" />,
  },
  {
    key: "with",
    header: "With",
    width: 130,
    holdsControl: (request) => options.takesThemOn && canBeTaken(request),
    render: (request) =>
      options.takesThemOn && canBeTaken(request) ? (
        <TakeRequestButton
          request={request}
          variant="secondary"
          size="sm"
          onTaken={options.onTaken}
        />
      ) : (
        <Text>{holderWords(request, options.readerId)}</Text>
      ),
  },
];

/**
 * What the families ask as a table on one paper card, from 768 (Admin-Requests): what and who, where it stands
 * and who has it. A new one is taken from its row; the row itself opens it.
 *
 *   <QueueTable requests={items} pressOf={open} chosenId={chosen?.id} … />
 */
export function QueueTable({ requests, pressOf, chosenId, ...options }: QueueTableProps) {
  const now = new Date();
  return (
    <TableCard testID="requests-table">
      <DataTable
        columns={columnsFor({ now, ...options })}
        rows={requests}
        keyExtractor={({ id }) => id}
        rowLink={pressOf}
        selectedKey={chosenId}
        rowAccessibilityLabel={(request) => requestSpoken(request, { now, ...options })}
      />
    </TableCard>
  );
}
