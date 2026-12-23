import { useMemo } from "react";
import { View } from "react-native";

import type { VendorListItem } from "@ampm/core";
import { DataTable, Row, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";
import { TableCard } from "@/features/hotels-admin/table-card";

import { VendorCover } from "./vendor-cover";
import { vendorRowLabel, type VendorPicking, type VendorsListProps } from "./vendor-picking";
import {
  ratingText,
  vendorDaysAnswer,
  vendorPlace,
  vendorStatusWords,
  vendorWork,
} from "./vendors.format";

interface CellProps {
  readonly vendor: VendorListItem;
}

/** Their first picture or a drawing of what they do, the name, and what they do. */
function VendorCell({ vendor, picking }: CellProps & Pick<VendorsListProps, "picking">) {
  return (
    <Row gap={3.5}>
      {picking ? <PickMark isPicked={picking.picked.includes(vendor.id)} /> : null}
      <VendorCover vendor={vendor} className="h-11.5 w-14 shrink-0 rounded-lg" />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={2}>
          {vendor.name}
        </Text>
        <Text tone="muted" numberOfLines={1} className="text-md">
          {vendorWork(vendor)}
        </Text>
      </View>
    </Row>
  );
}

function DaysCell({ vendor }: CellProps) {
  const answer = vendorDaysAnswer(vendor);
  return answer ? <StatusChip label={answer.label} tone={answer.tone} size="sm" /> : null;
}

function StatusCell({ vendor }: CellProps) {
  const { label, tone } = vendorStatusWords(vendor.status);
  return <StatusChip label={label} tone={tone} size="sm" />;
}

const WHERE: DataTableColumn<VendorListItem> = {
  key: "where",
  header: "Where",
  width: 110,
  grow: true,
  render: (vendor) => <Text numberOfLines={2}>{vendorPlace(vendor) ?? "—"}</Text>,
};

const ON_THOSE_DAYS: DataTableColumn<VendorListItem> = {
  key: "days",
  header: "On those days",
  width: 130,
  render: (vendor) => <DaysCell vendor={vendor} />,
};

const RATING: DataTableColumn<VendorListItem> = {
  key: "rating",
  header: "Our rating",
  width: 135,
  internal: true,
  render: (vendor) => (
    <Text className="tabular-nums">
      {ratingText("internalRating" in vendor ? vendor.internalRating : null)}
    </Text>
  ),
};

const STANDING: DataTableColumn<VendorListItem> = {
  key: "status",
  header: "Where we stand",
  width: 175,
  render: (vendor) => <StatusCell vendor={vendor} />,
};

/**
 * The columns its reader gets: how a vendor is rated, and whether it is free on the days asked about, only from a
 * list that says so. "Weddings with us", "Next job" and "Contract" (Admin-Vendors) join with what they count (4d, 4f).
 */
function columnsFor(
  vendors: readonly VendorListItem[],
  picking: VendorPicking | undefined,
): DataTableColumn<VendorListItem>[] {
  const isRated = vendors.some((vendor) => "internalRating" in vendor);
  const isAsked = vendors.some((vendor) => "availability" in vendor);
  const columns: (DataTableColumn<VendorListItem> | false)[] = [
    {
      key: "vendor",
      header: "Vendor",
      width: 230,
      grow: true,
      render: (vendor) => <VendorCell vendor={vendor} picking={picking} />,
    },
    WHERE,
    isAsked && ON_THOSE_DAYS,
    isRated && RATING,
    STANDING,
  ];
  return columns.filter((column) => column !== false);
}

/**
 * The vendors as a table on one paper card, from 768 (Admin-Vendors): what each does and where, how AMPM rates it,
 * whether it is free, and where AMPM stands with it. A row opens the vendor or, while some are being picked, picks it.
 *
 *   <VendorsTable vendors={page.items} linkTo={linkTo} />
 */
export function VendorsTable({ vendors, linkTo, picking }: VendorsListProps) {
  const columns = useMemo(() => columnsFor(vendors, picking), [vendors, picking]);
  const press = picking
    ? { onRowPress: (vendor: VendorListItem) => picking.onToggle(vendor.id) }
    : { rowLink: (vendor: VendorListItem) => linkTo(vendor.id) };
  return (
    <TableCard testID="vendors-table">
      <DataTable
        columns={columns}
        rows={vendors}
        keyExtractor={(vendor) => vendor.id}
        {...press}
        rowAccessibilityLabel={(vendor) => vendorRowLabel(vendor, picking)}
      />
    </TableCard>
  );
}
