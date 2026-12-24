import { View } from "react-native";

import { indiaDay } from "@ampm/core";
import { Button, Checkbox, DateRangeField, Row, Select } from "@ampm/ui";

import { useVendorPermissions } from "./use-vendor-permissions";
import {
  ANY_STATUS,
  NO_VENDOR_FILTERS,
  vendorDaysError,
  vendorFilterCount,
  type VendorFilters,
} from "./vendor-filters";
import { VENDOR_STATUS_OPTIONS } from "./vendors.format";

/** The days somebody needs a vendor are still to come: no look back, only any days or some. */
const PRESETS = [{ key: "all", label: "Any days" }] as const;

export interface VendorsFilterRowProps {
  readonly filters: VendorFilters;
  readonly onChange: (filters: VendorFilters) => void;
}

/** The days somebody needs a vendor, and whether to leave out who is taken; for the few who read when one is free. */
function DaysFilter({ filters, onChange }: VendorsFilterRowProps) {
  const { days, onlyFree } = filters;
  const error = vendorDaysError(days);
  const isAsking = days.from !== undefined && error === undefined;
  return (
    <>
      <View className="min-w-48 flex-1 md:w-64 md:flex-none">
        <DateRangeField
          label="Free on"
          value={days}
          onChange={(next) => onChange({ ...filters, days: next })}
          presets={PRESETS}
          earliest={indiaDay(new Date())}
          errorText={error}
          sheetTitle="The days you need them"
          testID="vendors-filter-days"
        />
      </View>
      {isAsking ? (
        <Checkbox
          checked={onlyFree}
          onCheckedChange={(next) => onChange({ ...filters, onlyFree: next })}
          label="Leave out who is taken"
          testID="vendors-filter-free"
        />
      ) : null}
    </>
  );
}

/**
 * The list's filters (TW-60, D-329): where AMPM stands with a vendor, and the days somebody needs one. They wrap on
 * a phone.
 *
 *   <VendorsFilterRow filters={filters} onChange={setFilters} />
 */
export function VendorsFilterRow({ filters, onChange }: VendorsFilterRowProps) {
  const { days } = useVendorPermissions();
  return (
    <Row gap={3} wrap align="end" testID="vendors-filter-row">
      <View className="min-w-48 flex-1 md:w-56 md:flex-none">
        <Select
          label="Where we stand"
          value={filters.status}
          options={[{ value: ANY_STATUS, label: "Any" }, ...VENDOR_STATUS_OPTIONS]}
          onChange={(status) => onChange({ ...filters, status })}
          testID="vendors-filter-status"
        />
      </View>
      {days.canRead ? <DaysFilter filters={filters} onChange={onChange} /> : null}
      {vendorFilterCount(filters) > 0 ? (
        <Button
          variant="ghost"
          size="sm"
          icon="x"
          onPress={() => onChange(NO_VENDOR_FILTERS)}
          testID="vendors-filter-clear"
        >
          Clear filters
        </Button>
      ) : null}
    </Row>
  );
}
