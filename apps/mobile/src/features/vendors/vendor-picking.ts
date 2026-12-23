import type { VendorListItem, VendorWorkSummary } from "@ampm/core";
import type { PageLink } from "@ampm/ui";

import { vendorRowSummary } from "./vendors.format";

/* What the vendors' table and a phone's rows share: the vendors, where a row leads, and picking several. */

/** While vendors are being picked: which are, and what a press on one does. */
export interface VendorPicking {
  readonly picked: readonly string[];
  readonly onToggle: (vendorId: string) => void;
}

export interface VendorsListProps {
  readonly vendors: readonly VendorListItem[];
  readonly linkTo: (vendorId: string) => PageLink;
  readonly picking?: VendorPicking | undefined;
  /** What each does for AMPM, by its id; absent for who may not read every wedding's vendors and contracts. */
  readonly work?: ReadonlyMap<string, VendorWorkSummary> | undefined;
}

/** A row's spoken name: the vendor, after what a press does to it while some are being picked. */
export function vendorRowLabel(
  vendor: VendorListItem,
  { picking, work }: Pick<VendorsListProps, "picking" | "work">,
): string {
  const summary = vendorRowSummary(vendor, work?.get(vendor.id));
  if (!picking) return summary;
  return `${picking.picked.includes(vendor.id) ? "Picked" : "Pick"}. ${summary}`;
}
