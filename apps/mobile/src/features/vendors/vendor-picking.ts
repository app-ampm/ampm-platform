import type { VendorListItem } from "@ampm/core";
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
}

/** A row's spoken name: the vendor, after what a press does to it while some are being picked. */
export function vendorRowLabel(vendor: VendorListItem, picking: VendorPicking | undefined): string {
  const summary = vendorRowSummary(vendor);
  if (!picking) return summary;
  return `${picking.picked.includes(vendor.id) ? "Picked" : "Pick"}. ${summary}`;
}
