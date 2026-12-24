import { useState } from "react";
import { View } from "react-native";

import { useVendors, type CursorListResult } from "@ampm/api-client";
import type { VendorListItem } from "@ampm/core";
import { Checkbox, LoadMore, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { useVendorPermissions } from "@/features/vendors/use-vendor-permissions";

import { daysAsked } from "./vendor-options.format";
import { isOnOffer, pickDetail } from "./vendor-picks";

export interface VendorPickerProps {
  readonly categoryId: string;
  /** The days they are needed, which each says whether it is free on. */
  readonly days: { readonly from: string; readonly to: string };
  /** The vendors the wedding has for this already. */
  readonly offered: ReadonlySet<string>;
  readonly picked: readonly string[];
  readonly onTick: (vendorId: string, isOn: boolean) => void;
}

interface ChoicesProps extends Pick<VendorPickerProps, "offered" | "picked" | "onTick"> {
  readonly vendors: CursorListResult<VendorListItem>;
  readonly hasWords: boolean;
}

function Choices({ vendors, hasWords, offered, picked, onTick }: ChoicesProps) {
  const shown = vendors.items.filter(isOnOffer);
  if (shown.length === 0 && !vendors.hasMore) {
    return (
      <Text tone="muted" testID="vendor-picker-none">
        {hasWords ? "Nobody by that name does this." : "AMPM has nobody for this work yet."}
      </Text>
    );
  }
  return (
    <View className="gap-1">
      {shown.map((vendor) => (
        <Checkbox
          key={vendor.id}
          checked={picked.includes(vendor.id) && !offered.has(vendor.id)}
          disabled={offered.has(vendor.id)}
          onCheckedChange={(isOn) => onTick(vendor.id, isOn)}
          label={vendor.name}
          description={pickDetail(vendor, offered.has(vendor.id))}
          testID={`pick-vendor-${vendor.id}`}
        />
      ))}
      <LoadMore
        hasMore={vendors.hasMore}
        loading={vendors.isLoadingMore}
        failed={vendors.loadMoreError}
        onLoadMore={vendors.loadMore}
        testID="vendor-picker-more"
      />
    </View>
  );
}

/**
 * AMPM's vendors for one kind of work, to tick (TW-38): by name, each with whether it is free on the days it is
 * needed, for who may read that. Those AMPM doesn't use now are left out.
 *
 *   <VendorPicker categoryId={categoryId} days={days} offered={offered} picked={vendorIds} onTick={tick} />
 */
export function VendorPicker({ categoryId, days, ...choice }: VendorPickerProps) {
  const [search, setSearch] = useState("");
  const { days: availability } = useVendorPermissions();
  const vendors = useVendors(
    { categoryId, ...(search ? { search } : {}), ...(availability.canRead ? days : {}) },
    { keepPreviousData: true },
  );
  return (
    <Stack gap={3} testID="vendor-picker">
      <Stack>
        <Text variant="label">Who to offer</Text>
        <Text tone="muted">{`They’re needed ${daysAsked(days)}.`}</Text>
      </Stack>
      <SearchField label="Find a vendor" onSearch={setSearch} testID="vendor-picker-search" />
      {vendors.isError ? (
        <SectionError title="Vendors" error={vendors.error} onRetry={vendors.refetch} />
      ) : vendors.isPending ? (
        <Skeleton className="h-32 w-full" testID="vendor-picker-loading" />
      ) : (
        <Choices vendors={vendors} hasWords={search !== ""} {...choice} />
      )}
    </Stack>
  );
}
