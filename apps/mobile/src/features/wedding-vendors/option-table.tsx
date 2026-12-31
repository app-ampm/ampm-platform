import type { VendorOptionItem } from "@ampm/core";
import { DataTable, Row, StatusChip, Text, type DataTableColumn } from "@ampm/ui";
import { View } from "react-native";

import {
  figuresSummary,
  versionChip,
  type PriceFigures,
} from "@/features/vendor-prices/vendor-prices.format";
import { VendorCover } from "@/features/vendors/vendor-cover";
import { Cost, Margin, Price } from "@/features/wedding-budget/budget-amounts";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OptionMarks } from "./option-marks";
import { optionSummary, whatFor } from "./vendor-options.format";

/** What the reader may have of the vendors' prices, and each vendor's. */
export interface OptionPrices {
  /** The vendors' quotes, and with them what each price leaves AMPM. */
  readonly readsCosts: boolean;
  readonly figuresOf: (optionId: string) => PriceFigures;
}

export interface OptionTableProps {
  readonly projectId: string;
  readonly options: readonly VendorOptionItem[];
  readonly prices: OptionPrices;
}

function VendorCell({ option }: { readonly option: VendorOptionItem }) {
  return (
    <Row gap={3.5}>
      <VendorCover
        vendor={{ ...option.vendor, primaryCategory: option.category }}
        className="h-13 w-16 shrink-0 rounded-lg"
        isSmall
      />
      <View className="min-w-0 flex-1 gap-1">
        <Text weight="extrabold" numberOfLines={2}>
          {option.vendor.name}
        </Text>
        <Text tone="muted" className="text-md">
          {whatFor(option, new Date())}
        </Text>
        <Row gap={2} wrap>
          <OptionMarks option={option} size="sm" />
        </Row>
      </View>
    </Row>
  );
}

/** The price that counts, and where it stands with the family. */
function PriceCell({ version }: PriceFigures) {
  return (
    <View className="items-end gap-1">
      <Price amount={version?.amount ?? null} none="No price yet" isStrong />
      {version ? <StatusChip {...versionChip(version)} size="sm" /> : null}
    </View>
  );
}

const marginOf = ({ version }: PriceFigures): number | null =>
  version && "cost" in version ? version.marginPercent : null;

// 618 in all, which fits the card at 768 beside the folded menu.
function columnsOf({ readsCosts, figuresOf }: OptionPrices): DataTableColumn<VendorOptionItem>[] {
  return [
    {
      key: "vendor",
      header: "Vendor",
      width: 230,
      grow: true,
      render: (option) => <VendorCell option={option} />,
    },
    {
      key: "price",
      header: "Client pays",
      width: 152,
      align: "end",
      render: ({ id }) => <PriceCell {...figuresOf(id)} />,
    },
    ...(readsCosts
      ? [
          {
            key: "quote",
            header: "Their quote",
            width: 128,
            align: "end",
            internal: true,
            render: ({ id }) => (
              <Cost amount={figuresOf(id).quote?.amount ?? null} none="No quote yet" />
            ),
          } satisfies DataTableColumn<VendorOptionItem>,
          {
            key: "margin",
            header: "Margin",
            width: 108,
            align: "end",
            internal: true,
            render: ({ id }) => <Margin percent={marginOf(figuresOf(id))} />,
          } satisfies DataTableColumn<VendorOptionItem>,
        ]
      : []),
  ];
}

/**
 * The vendors offered for one kind of work side by side from 768 up (Admin-VendorOptions, D-332): what the family
 * would pay for each, and beside it what the vendor asks and what that leaves AMPM, for the few who may know.
 */
export function OptionTable({ projectId, options, prices }: OptionTableProps) {
  const link = usePageLink();
  const labelOf = (option: VendorOptionItem): string =>
    [optionSummary(option, new Date()), figuresSummary(prices.figuresOf(option.id))]
      .filter((part) => part !== null)
      .join(", ");
  return (
    <DataTable
      columns={columnsOf(prices)}
      rows={options}
      keyExtractor={({ id }) => id}
      rowLink={({ id }) => link(weddingVendorHref(projectId, id))}
      rowAccessibilityLabel={labelOf}
      testID="options-table"
    />
  );
}
