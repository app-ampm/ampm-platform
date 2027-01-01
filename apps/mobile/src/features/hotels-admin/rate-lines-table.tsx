import { clientAmount, ratePercentLabel, type RateItemView } from "@ampm/core";
import { DataTable, MoneyText, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import { HotelPartCell, managedColumns } from "./hotel-row-cells";
import type { RateItemPlaces } from "./hotels-admin.format";
import { internalRateText, rateLine, ratePer } from "./rate-lines.format";
import { RowActions } from "./row-actions";

export interface RateLinesTableProps {
  readonly items: readonly RateItemView[];
  /** The hotel's live rooms and venues, which name what a line prices; undefined until it loads. */
  readonly places: RateItemPlaces | undefined;
  /** Lines only the team sees: their amounts are never written as a client's. Inside an InternalPanel. */
  readonly isInternal?: boolean | undefined;
  /** Absent on a season that is over, whose lines are read-only, and for a person who may not. */
  readonly onEdit?: ((item: RateItemView) => void) | undefined;
  readonly onDelete?: ((item: RateItemView) => void) | undefined;
  readonly testID?: string | undefined;
}

/** What a client reads: the amount or the range in rupees, or the percentage. */
function ClientPrice({ item }: { readonly item: RateItemView }) {
  if (item.unit === "percent") {
    return (
      <Text weight="semibold" tone="primary" className="text-md">
        {ratePercentLabel(item)}
      </Text>
    );
  }
  return (
    <MoneyText
      amount={clientAmount(item.amount.minor)}
      amountMax={item.amountMax ? clientAmount(item.amountMax.minor) : null}
      className="text-md"
    />
  );
}

const PER: DataTableColumn<RateItemView> = {
  key: "per",
  header: "For",
  width: 88,
  render: (item) => <Text className="text-md">{ratePer(item)}</Text>,
};

function rateColumns(
  props: RateLinesTableProps,
  isStacked: boolean,
): DataTableColumn<RateItemView>[] {
  const { places, isInternal = false, onEdit, onDelete } = props;
  const lead: DataTableColumn<RateItemView> = {
    key: "what",
    header: "Rate",
    width: 150,
    grow: true,
    render: (item) => {
      const { title, detail } = rateLine(item, places);
      return <HotelPartCell name={title} detail={detail} testID={`rate-item-${item.id}`} />;
    },
  };
  const price: DataTableColumn<RateItemView> = {
    key: "price",
    header: isInternal ? "Amount" : "Clients see",
    width: isInternal ? 180 : 204,
    minWidth: isInternal ? 160 : 190,
    align: isStacked ? "start" : "end",
    render: (item) =>
      isInternal ? (
        <Text weight="semibold" tone="primary" className="text-md tabular-nums">
          {internalRateText(item)}
        </Text>
      ) : (
        <ClientPrice item={item} />
      ),
  };
  const actions = (item: RateItemView) => {
    const { spoken } = rateLine(item, places);
    return (
      <RowActions
        editLabel={`Edit ${spoken}`}
        deleteLabel={`Remove ${spoken}`}
        onEdit={onEdit ? () => onEdit(item) : undefined}
        onDelete={onDelete ? () => onDelete(item) : undefined}
        testID={`rate-item-${item.id}`}
      />
    );
  };
  return managedColumns({
    lead,
    rest: [PER, price],
    actions: onEdit || onDelete ? actions : null,
    isStacked,
  });
}

/**
 * The lines of one season (ARateCard): what each prices and includes, what the price is for, what clients see, and
 * Edit and Remove. The hotel's own published rates; AMPM's cost and margin are not recorded here.
 *
 *   <RateLinesTable items={shown} places={hotel} onEdit={edit} onDelete={remove} />
 */
export function RateLinesTable(props: RateLinesTableProps) {
  const isStacked = !useLayoutAt("md");
  return (
    <TablePanel>
      <DataTable
        columns={rateColumns(props, isStacked)}
        rows={props.items}
        keyExtractor={(item) => item.id}
        testID={props.testID}
      />
    </TablePanel>
  );
}
