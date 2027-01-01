import { useMemo, type ReactNode } from "react";
import { View } from "react-native";

import type { VendorListItem, VendorWorkSummary } from "@ampm/core";
import { DataTable, Row, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";
import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { vendorRowLabel, type VendorsListProps } from "./vendor-picking";
import {
  nextContractMark,
  nextJobWords,
  ratingText,
  vendorDaysAnswer,
  vendorPlace,
  vendorStatusWords,
  vendorWork,
  weddingCountWords,
} from "./vendors.format";

type Column = DataTableColumn<VendorListItem>;
type Work = ReadonlyMap<string, VendorWorkSummary>;

const cell = (words: ReactNode) => <Text className="text-md">{words}</Text>;

interface NameProps {
  readonly vendor: VendorListItem;
  readonly isPicked: boolean | undefined;
  /** What they do and where, on a tablet, whose table has no room to say it in columns. */
  readonly hasLine: boolean;
}

function NameCell({ vendor, isPicked, hasLine }: NameProps) {
  return (
    <Row gap={3}>
      {isPicked === undefined ? null : <PickMark isPicked={isPicked} />}
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {vendor.name}
        </Text>
        {hasLine ? (
          <Text tone="muted" className="text-sm">
            {[vendorWork(vendor), vendorPlace(vendor)].filter(Boolean).join(", ")}
          </Text>
        ) : null}
      </View>
    </Row>
  );
}

const DOES: Column = {
  key: "does",
  header: "Does",
  width: 140,
  render: (vendor) => cell(vendorWork(vendor)),
};

const FROM: Column = {
  key: "from",
  header: "From",
  width: 105,
  render: (vendor) => cell(vendorPlace(vendor) ?? "Not said"),
};

const ON_THOSE_DAYS: Column = {
  key: "days",
  header: "On those days",
  width: 120,
  render: (vendor) => {
    const answer = vendorDaysAnswer(vendor);
    return answer ? <StatusMark {...answer} /> : null;
  },
};

/** The day of their next wedding with AMPM, and under it whether its contract is signed. */
function NextJobCell({ work }: { readonly work: VendorWorkSummary }) {
  const day = nextJobWords(work, new Date());
  const contract = nextContractMark(work);
  if (!day) return <Text className="text-md">None</Text>;
  return (
    <View>
      <Text className="text-md">{day}</Text>
      {contract ? <StatusMark {...contract} /> : null}
    </View>
  );
}

/** What each does for AMPM: how many weddings, and which comes next. */
const workColumns = (work: Work): readonly Column[] => [
  {
    key: "weddings",
    header: "With us",
    width: 105,
    render: ({ id }) => {
      const its = work.get(id);
      return its ? cell(weddingCountWords(its)) : null;
    },
  },
  {
    key: "next",
    header: "Next job",
    width: 125,
    render: ({ id }) => {
      const its = work.get(id);
      return its ? <NextJobCell work={its} /> : null;
    },
  },
];

/** Where AMPM stands with them, and under it how AMPM rates them, for whoever may read that. */
const STANDING: Column = {
  key: "status",
  header: "Status",
  width: 160,
  render: (vendor) => {
    const rating = "internalRating" in vendor ? vendor.internalRating : null;
    return (
      <View>
        <StatusMark {...vendorStatusWords(vendor.status)} />
        {rating === null ? null : (
          <Text tone="muted" className="text-sm">{`Rated ${ratingText(rating)}`}</Text>
        )}
      </View>
    );
  },
};

interface ColumnsOf extends Pick<VendorsListProps, "vendors" | "picking" | "work"> {
  readonly isShort: boolean;
}

// The widths add up to 650 at most on a tablet and to 910 from 1280, inside the page beside the menu at each.
function columnsFor({ vendors, picking, work, isShort }: ColumnsOf): Column[] {
  return [
    {
      key: "vendor",
      header: "Vendor",
      width: isShort ? 140 : 155,
      grow: true,
      render: (vendor) => (
        <NameCell
          vendor={vendor}
          isPicked={picking?.picked.includes(vendor.id)}
          hasLine={isShort}
        />
      ),
    },
    ...(isShort ? [] : [DOES, FROM]),
    ...(work ? workColumns(work) : []),
    ...(vendors.some((vendor) => "availability" in vendor) ? [ON_THOSE_DAYS] : []),
    STANDING,
  ];
}

/**
 * The vendors as a table (AVendorList): what each does and where, its weddings with AMPM, whether the contract for the
 * next is signed, in gold where it is not, whether it is free on the days asked about and where AMPM stands with it. On
 * a phone each is a block with the same facts under its name (AmVendorList). A row opens the vendor or, while some are
 * being picked, picks it.
 *
 *   <VendorsPageTable vendors={page.items} linkTo={linkTo} work={work} />
 */
export function VendorsPageTable({ vendors, linkTo, picking, work }: VendorsListProps) {
  const isTablet = useLayoutAt("md");
  const isDesk = useLayoutAt("xl");
  const isShort = isTablet && !isDesk;
  const columns = useMemo(
    () => columnsFor({ vendors, picking, work, isShort }),
    [vendors, picking, work, isShort],
  );
  return (
    <TablePanel testID="vendors-table">
      <DataTable
        columns={columns}
        rows={vendors}
        keyExtractor={(vendor) => vendor.id}
        rowLink={(vendor) =>
          picking ? { onPress: () => picking.onToggle(vendor.id) } : linkTo(vendor.id)
        }
        rowAccessibilityLabel={(vendor) => vendorRowLabel(vendor, { picking, work })}
      />
    </TablePanel>
  );
}
