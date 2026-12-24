import type { VendorCounts } from "@ampm/core";
import { Button, Row, ScreenHeader, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { useVendorPermissions } from "./use-vendor-permissions";
import { vendorsTitle } from "./vendors.format";

const SEARCH_LABEL = "Name or city";

export interface VendorsHeaderProps {
  readonly counts: VendorCounts | undefined;
  readonly onSearch: (words: string) => void;
}

function AddVendorButton({ isWide }: { readonly isWide: boolean }) {
  const link = usePageLink();
  return (
    <Button
      size={isWide ? "md" : "sm"}
      icon="plus"
      {...link("/vendors/new")}
      accessibilityLabel="Add a vendor"
      testID="vendors-add"
    >
      {isWide ? "Add a vendor" : undefined}
    </Button>
  );
}

/**
 * The vendors' header (Admin-Vendors): how many there are, a search, and the way to add one for the Vendor
 * Coordinator and the Super Admin.
 *
 *   <VendorsHeader counts={counts} onSearch={setSearch} />
 */
export function VendorsHeader({ counts, onSearch }: VendorsHeaderProps) {
  const { isWide } = useWindowClass();
  const { isOff, canCreate } = useVendorPermissions();
  if (isOff) return <ScreenHeader title="Vendors" />;
  const search = (className: string) => (
    <SearchField
      label={SEARCH_LABEL}
      onSearch={onSearch}
      className={className}
      testID="vendors-search"
    />
  );
  const add = canCreate ? <AddVendorButton isWide={isWide} /> : null;
  return (
    <Stack gap={4.5}>
      <ScreenHeader
        title={vendorsTitle(counts)}
        subtitle="Clients never see this list, or anyone’s phone number"
        trailing={isWide ? undefined : add}
        actions={
          isWide ? (
            <Row gap={3}>
              {search("w-56 xl:w-75")}
              {add}
            </Row>
          ) : undefined
        }
      />
      {isWide ? null : search("w-full")}
    </Stack>
  );
}
