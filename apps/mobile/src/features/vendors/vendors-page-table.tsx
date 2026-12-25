import { useMemo } from "react";
import { View } from "react-native";

import type { VendorListItem, VendorWorkSummary } from "@ampm/core";
import { cn, DataTable, Row, Text, type DataTableColumn } from "@ampm/ui";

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
} from "./vendors.format";

// The widths add up to 658, inside the page's own at 768 beside the narrow menu, so a tablet scrolls nothing sideways.
type Column = DataTableColumn<VendorListItem>;
type Work = ReadonlyMap<string, VendorWorkSummary>;

function VendorCell({
  vendor,
  isPicked,
}: {
  readonly vendor: VendorListItem;
  readonly isPicked: boolean | undefined;
}) {
  return (
    <Row gap={3}>
      {isPicked === undefined ? null : <PickMark isPicked={isPicked} />}
      <View className="min-w-0 flex-1">
        <Text weight="extrabold">{vendor.name}</Text>
        <Text tone="muted" className="text-md">
          {vendorWork(vendor)}
        </Text>
      </View>
    </Row>
  );
}

const WHERE: Column = {
  key: "where",
  header: "Where",
  width: 100,
  grow: true,
  render: (vendor) => <Text>{vendorPlace(vendor) ?? "Not said"}</Text>,
};

const ON_THOSE_DAYS: Column = {
  key: "days",
  header: "Those days",
  width: 112,
  render: (vendor) => {
    const answer = vendorDaysAnswer(vendor);
    return answer ? <StatusMark {...answer} /> : null;
  },
};

/** The day of their next wedding with AMPM, and under it whether its contract is signed. */
function NextJobCell({ work }: { readonly work: VendorWorkSummary }) {
  const day = nextJobWords(work, new Date());
  const contract = nextContractMark(work);
  if (!day) return <Text tone="muted">None</Text>;
  return (
    <View>
      <Text>{day}</Text>
      {contract ? <StatusMark {...contract} /> : null}
    </View>
  );
}

/** What each does for AMPM: how many weddings, and which comes next. */
const workColumns = (work: Work): readonly Column[] => [
  {
    key: "weddings",
    header: "Weddings",
    width: 98,
    render: ({ id }) => <Text className="tabular-nums">{work.get(id)?.weddings ?? ""}</Text>,
  },
  {
    key: "next",
    header: "Next job",
    width: 156,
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
  width: 154,
  render: (vendor) => {
    const { label, tone } = vendorStatusWords(vendor.status);
    const rating = "internalRating" in vendor ? vendor.internalRating : null;
    return (
      <View>
        <Text
          weight={tone === "danger" ? "bold" : "medium"}
          className={cn(tone === "danger" && "text-alert")}
        >
          {label}
        </Text>
        {rating === null ? null : (
          <Text tone="muted" className="text-md">{`Rated ${ratingText(rating)}`}</Text>
        )}
      </View>
    );
  },
};

function columnsFor({
  vendors,
  picking,
  work,
}: Pick<VendorsListProps, "vendors" | "picking" | "work">): Column[] {
  return [
    {
      key: "vendor",
      header: "Vendor",
      width: 150,
      grow: true,
      render: (vendor) => (
        <VendorCell vendor={vendor} isPicked={picking?.picked.includes(vendor.id)} />
      ),
    },
    WHERE,
    ...(vendors.some((vendor) => "availability" in vendor) ? [ON_THOSE_DAYS] : []),
    ...(work ? workColumns(work) : []),
    STANDING,
  ];
}

/**
 * The vendors as a table at a desk, in the team's new look: what each does and where, its weddings with AMPM, whether the
 * contract for the next is signed, in red where it is not, and where AMPM stands with it. A row opens the vendor or,
 * while some are being picked, picks it.
 *
 *   <VendorsPageTable vendors={page.items} linkTo={linkTo} work={work} />
 */
export function VendorsPageTable({ vendors, linkTo, picking, work }: VendorsListProps) {
  const columns = useMemo(() => columnsFor({ vendors, picking, work }), [vendors, picking, work]);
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
