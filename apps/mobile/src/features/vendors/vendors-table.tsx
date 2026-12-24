import { useMemo } from "react";
import { View } from "react-native";

import type { VendorListItem, VendorWorkSummary } from "@ampm/core";
import { DataTable, Row, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";
import { TableCard } from "@/features/hotels-admin/table-card";

import { VendorCover } from "./vendor-cover";
import { vendorRowLabel, type VendorPicking, type VendorsListProps } from "./vendor-picking";
import {
  nextContractWords,
  nextJobWords,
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

type Work = ReadonlyMap<string, VendorWorkSummary>;

function ContractCell({ work }: { readonly work: VendorWorkSummary | undefined }) {
  const words = work ? nextContractWords(work) : null;
  return words ? <StatusChip {...words} size="sm" /> : <Text>—</Text>;
}

/** What each does for AMPM (Admin-Vendors): how many weddings, which day is next, and whether that one is signed. */
const workColumns = (work: Work): DataTableColumn<VendorListItem>[] => [
  {
    key: "weddings",
    header: "Weddings",
    width: 105,
    render: ({ id }) => <Text className="tabular-nums">{work.get(id)?.weddings ?? "—"}</Text>,
  },
  {
    key: "next",
    header: "Next job",
    width: 95,
    render: ({ id }) => {
      const its = work.get(id);
      return <Text>{(its && nextJobWords(its, new Date())) ?? "—"}</Text>;
    },
  },
  {
    key: "contract",
    header: "Contract",
    width: 125,
    render: ({ id }) => <ContractCell work={work.get(id)} />,
  },
];

/**
 * The columns its reader gets: how a vendor is rated, and whether it is free on the days asked about, only from a
 * list that says so; and what it does for AMPM only for who may read every wedding's (D-335).
 */
function columnsFor(
  vendors: readonly VendorListItem[],
  picking: VendorPicking | undefined,
  work: Work | undefined,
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
    ...(work ? workColumns(work) : []),
    isRated && RATING,
    STANDING,
  ];
  return columns.filter((column) => column !== false);
}

/**
 * The vendors as a table on one paper card, from 768 (Admin-Vendors): what each does and where, its weddings with
 * AMPM, how AMPM rates it, whether it is free, and where AMPM stands with it. A row opens the vendor or, while some are being picked, picks it.
 *
 *   <VendorsTable vendors={page.items} linkTo={linkTo} />
 */
export function VendorsTable({ vendors, linkTo, picking, work }: VendorsListProps) {
  const columns = useMemo(() => columnsFor(vendors, picking, work), [vendors, picking, work]);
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
        rowAccessibilityLabel={(vendor) => vendorRowLabel(vendor, { picking, work })}
      />
    </TableCard>
  );
}
