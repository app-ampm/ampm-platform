import type { VendorListItem, VendorWorkSummary } from "@ampm/core";
import { Card, ListItem, StatusChip, Text } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";

import { VendorCover } from "./vendor-cover";
import { vendorRowLabel, type VendorsListProps } from "./vendor-picking";
import {
  vendorDaysAnswer,
  vendorPlace,
  vendorStatusWords,
  vendorWork,
  workLine,
} from "./vendors.format";

interface RowChipsProps {
  readonly vendor: VendorListItem;
  readonly work: VendorWorkSummary | undefined;
}

/** Whether they are free on the days asked about, where AMPM stands with them, and what they do for it next. */
function RowChips({ vendor, work }: RowChipsProps) {
  const days = vendorDaysAnswer(vendor);
  const status = vendorStatusWords(vendor.status);
  return (
    <>
      {days ? <StatusChip label={days.label} tone={days.tone} size="sm" /> : null}
      <StatusChip label={status.label} tone={status.tone} size="sm" />
      {work ? (
        <Text tone="muted" className="text-md">
          {workLine(work, new Date())}
        </Text>
      ) : null}
    </>
  );
}

/**
 * The vendors as rows on one paper card, on a phone: what each does, where, where AMPM stands with it and what it does
 * for AMPM next. A row opens the vendor or, while some are being picked, picks it.
 *
 *   <VendorsRows vendors={page.items} linkTo={linkTo} />
 */
export function VendorsRows({ vendors, linkTo, picking, work }: VendorsListProps) {
  return (
    <Card tone="paper" padding="none" className="px-4.5 py-2" testID="vendors-rows">
      {vendors.map((vendor, index) => (
        <ListItem
          key={vendor.id}
          tone="plain"
          title={vendor.name}
          titleLines={2}
          subtitle={vendorWork(vendor)}
          meta={vendorPlace(vendor) ?? undefined}
          leading={
            picking ? (
              <PickMark isPicked={picking.picked.includes(vendor.id)} />
            ) : (
              <VendorCover vendor={vendor} className="h-13 w-16 rounded-lg" isSmall />
            )
          }
          footer={<RowChips vendor={vendor} work={work?.get(vendor.id)} />}
          {...(picking ? { onPress: () => picking.onToggle(vendor.id) } : linkTo(vendor.id))}
          accessibilityLabel={vendorRowLabel(vendor, { picking, work })}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`vendor-row-${vendor.id}`}
        />
      ))}
    </Card>
  );
}
