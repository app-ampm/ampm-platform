import { View } from "react-native";

import type { VendorOptionItem } from "@ampm/core";
import { DataTable, Row, Text, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";
import { versionChip, type PriceFigures } from "@/features/vendor-prices/vendor-prices.format";
import { Cost, Margin, Price } from "@/features/wedding-budget/budget-amounts";
import { weddingVendorHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { OptionNotes, OptionStanding } from "./option-marks";
import { spokenOption } from "./option-rows";
import { whatFor } from "./vendor-options.format";

/** What the reader may have of the vendors' prices, and each vendor's. */
export interface OptionPrices {
  /** The vendors' quotes, and with them what each price leaves AMPM. */
  readonly readsCosts: boolean;
  readonly figuresOf: (optionId: string) => PriceFigures;
}

export interface OptionTableProps {
  readonly projectId: string;
  readonly options: readonly VendorOptionItem[];
  /** Null for someone who reads no prices. */
  readonly prices: OptionPrices | null;
}

type Column = DataTableColumn<VendorOptionItem>;

const VENDOR: Column = {
  key: "vendor",
  header: "Vendor",
  width: 140,
  grow: true,
  render: (option) => (
    <View>
      <Text weight="semibold" tone="primary" className="text-md" numberOfLines={2}>
        {option.vendor.name}
      </Text>
      <Row gap={2} wrap>
        <Text tone="muted" className="text-sm">
          {whatFor(option, new Date())}
        </Text>
        <OptionNotes option={option} />
      </Row>
    </View>
  ),
};

const STANDING: Column = {
  key: "standing",
  header: "With the family",
  width: 136,
  grow: true,
  render: (option) => (
    <View className="gap-1">
      <OptionStanding option={option} />
    </View>
  ),
};

/** The price that counts, and where it stands with the family. */
function PriceCell({ version }: PriceFigures) {
  return (
    <View className="items-end">
      <Price amount={version?.amount ?? null} none="No price yet" isStrong />
      {version ? (
        <Text tone="muted" className="text-right text-sm">
          {versionChip(version).label}
        </Text>
      ) : null}
    </View>
  );
}

const marginOf = ({ version }: PriceFigures): number | null =>
  version && "cost" in version ? version.marginPercent : null;

const priceColumn = ({ figuresOf }: OptionPrices): Column => ({
  key: "price",
  header: "Client pays",
  width: 116,
  align: "end",
  render: ({ id }) => <PriceCell {...figuresOf(id)} />,
});

/** AMPM's own two, for the few who may know: nobody else has so much as their headings. */
const ownColumns = ({ figuresOf }: OptionPrices): readonly Column[] => [
  {
    key: "quote",
    header: "Their quote",
    width: 112,
    align: "end",
    internal: true,
    render: ({ id }) => <Cost amount={figuresOf(id).quote?.amount ?? null} none="No quote yet" />,
  },
  {
    key: "margin",
    header: "Margin",
    width: 86,
    align: "end",
    internal: true,
    render: ({ id }) => <Margin percent={marginOf(figuresOf(id))} />,
  },
];

// 590 in all, which fits beside the card of the chosen one from 1280 up, and a tablet beside the folded menu.
const columnsOf = (prices: OptionPrices | null): readonly Column[] => [
  VENDOR,
  STANDING,
  ...(prices ? [priceColumn(prices)] : []),
  ...(prices?.readsCosts ? ownColumns(prices) : []),
];

/**
 * The vendors offered for one kind of work side by side from 768 up (AVendors, D-332): where each stands, what the
 * family would pay for it, and beside that what the vendor asks and what that leaves AMPM, for the few who may know.
 */
export function OptionTable({ projectId, options, prices }: OptionTableProps) {
  const link = usePageLink();
  return (
    <TablePanel>
      <DataTable
        columns={columnsOf(prices)}
        rows={options}
        keyExtractor={({ id }) => id}
        rowLink={({ id }) => link(weddingVendorHref(projectId, id))}
        rowAccessibilityLabel={(option) => spokenOption(option, prices?.figuresOf(option.id))}
        testID="options-table"
      />
    </TablePanel>
  );
}
