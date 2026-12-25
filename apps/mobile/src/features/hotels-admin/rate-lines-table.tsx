import { View } from "react-native";

import { clientAmount, ratePercentLabel, type RateItemView } from "@ampm/core";
import { DataTable, MoneyText, Text, type DataTableColumn } from "@ampm/ui";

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
  if (item.unit === "percent") return <Text weight="bold">{ratePercentLabel(item)}</Text>;
  return (
    <MoneyText
      amount={clientAmount(item.amount.minor)}
      amountMax={item.amountMax ? clientAmount(item.amountMax.minor) : null}
      variant="body"
      weight="bold"
    />
  );
}

function WhatCell({
  item,
  places,
}: { readonly item: RateItemView } & Pick<RateLinesTableProps, "places">) {
  const { title, detail } = rateLine(item, places);
  return (
    <View testID={`rate-item-${item.id}`}>
      <Text weight="bold" className="text-lg">
        {title}
      </Text>
      {detail ? (
        <Text tone="muted" className="text-md">
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

function rateColumns(props: RateLinesTableProps): DataTableColumn<RateItemView>[] {
  const { places, isInternal = false, onEdit, onDelete } = props;
  const columns: DataTableColumn<RateItemView>[] = [
    {
      key: "what",
      header: "What",
      width: 160,
      grow: true,
      render: (item) => <WhatCell item={item} places={places} />,
    },
    { key: "per", header: "For", width: 108, render: (item) => <Text>{ratePer(item)}</Text> },
    {
      key: "price",
      header: isInternal ? "Amount" : "Clients see",
      width: isInternal ? 180 : 208,
      align: "end",
      render: (item) =>
        isInternal ? (
          <Text weight="bold" className="tabular-nums">
            {internalRateText(item)}
          </Text>
        ) : (
          <ClientPrice item={item} />
        ),
    },
  ];
  if (!onEdit && !onDelete) return columns;
  return [
    ...columns,
    {
      key: "actions",
      header: "",
      width: 112,
      align: "end",
      render: (item) => {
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
      },
    },
  ];
}

/**
 * The lines of one season (Admin-Rates): what each prices, what the price is for, what clients see, and
 * Edit and Remove. The hotel's own published rates; AMPM's cost and margin are not recorded here.
 *
 *   <RateLinesTable items={shown} places={hotel} onEdit={edit} onDelete={remove} />
 */
export function RateLinesTable(props: RateLinesTableProps) {
  return (
    // The rows' own inset lines them up with the card's heading.
    <View className="-mx-3">
      <DataTable
        columns={rateColumns(props)}
        rows={props.items}
        keyExtractor={(item) => item.id}
        testID={props.testID}
      />
    </View>
  );
}
