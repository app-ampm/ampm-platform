import type { VendorListItem } from "@ampm/core";
import { Card, ListItem, StatusChip } from "@ampm/ui";

import { PickMark } from "@/components/pick-mark";

import { VendorCover } from "./vendor-cover";
import { vendorRowLabel, type VendorsListProps } from "./vendor-picking";
import { vendorDaysAnswer, vendorPlace, vendorStatusWords, vendorWork } from "./vendors.format";

/** Whether they are free on the days asked about, and where AMPM stands with them. */
function RowChips({ vendor }: { readonly vendor: VendorListItem }) {
  const days = vendorDaysAnswer(vendor);
  const status = vendorStatusWords(vendor.status);
  return (
    <>
      {days ? <StatusChip label={days.label} tone={days.tone} size="sm" /> : null}
      <StatusChip label={status.label} tone={status.tone} size="sm" />
    </>
  );
}

/**
 * The vendors as rows on one paper card, on a phone: what each does, where, and where AMPM stands with it. A row
 * opens the vendor or, while some are being picked, picks it.
 *
 *   <VendorsRows vendors={page.items} linkTo={linkTo} />
 */
export function VendorsRows({ vendors, linkTo, picking }: VendorsListProps) {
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
              <VendorCover vendor={vendor} className="h-13 w-16 rounded-lg" />
            )
          }
          footer={<RowChips vendor={vendor} />}
          {...(picking ? { onPress: () => picking.onToggle(vendor.id) } : linkTo(vendor.id))}
          accessibilityLabel={vendorRowLabel(vendor, picking)}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`vendor-row-${vendor.id}`}
        />
      ))}
    </Card>
  );
}
