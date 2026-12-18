import type { ReactNode } from "react";
import { View } from "react-native";

import { Button, DateRangeField, Row, Select } from "@ampm/ui";

import {
  activeFilterCount,
  ANY,
  NO_LEAD_FILTERS,
  OWNER_ANY,
  OWNER_ME,
  OWNER_UNASSIGNED,
  type LeadFilters,
} from "./lead-filters";
import { useDestinationOptions, useOwnerOptions, useSourceOptions } from "./lead-pickers";

/** The wedding-date field offers no past-looking presets: "Any dates" or a range typed in. */
const WEDDING_PRESETS = [{ key: "all", label: "Any dates" }] as const;

export interface LeadsFilterRowProps {
  readonly filters: LeadFilters;
  readonly onChange: (filters: LeadFilters) => void;
}

function Slot({ children }: { readonly children: ReactNode }) {
  return <View className="min-w-40 flex-1 md:w-48 md:flex-none">{children}</View>;
}

interface PickerProps {
  readonly filters: LeadFilters;
  readonly set: (patch: Partial<LeadFilters>) => void;
}

function OwnerPicker({ filters, set }: PickerProps) {
  const owners = useOwnerOptions();
  return (
    <Slot>
      <Select
        label="Owner"
        value={filters.owner}
        options={[
          { value: OWNER_ANY, label: "Everyone" },
          { value: OWNER_ME, label: "Me" },
          { value: OWNER_UNASSIGNED, label: "Unassigned" },
          ...owners,
        ]}
        onChange={(owner) => set({ owner })}
        searchable
        sheetTitle="Owner"
        testID="leads-filter-owner"
      />
    </Slot>
  );
}

function SourcePicker({ filters, set }: PickerProps) {
  const sources = useSourceOptions();
  return (
    <Slot>
      <Select
        label="Source"
        value={filters.source}
        options={[{ value: ANY, label: "All sources" }, ...sources]}
        onChange={(source) => set({ source })}
        sheetTitle="Source"
        testID="leads-filter-source"
      />
    </Slot>
  );
}

function DestinationPicker({ filters, set }: PickerProps) {
  const destinations = useDestinationOptions();
  return (
    <Slot>
      <Select
        label="Destination"
        value={filters.destination}
        options={[{ value: ANY, label: "All destinations" }, ...destinations]}
        onChange={(destination) => set({ destination })}
        searchable
        sheetTitle="Destination"
        testID="leads-filter-destination"
      />
    </Slot>
  );
}

/**
 * The pipeline's filters (T2, TW-10, D-234): owner, source and destination as pickers, and the
 * wedding dates as a range; "Clear filters" once any is set. They wrap on a phone.
 *
 *   <LeadsFilterRow filters={filters} onChange={setFilters} />
 */
export function LeadsFilterRow({ filters, onChange }: LeadsFilterRowProps) {
  const set = (patch: Partial<LeadFilters>): void => onChange({ ...filters, ...patch });
  return (
    <Row gap={2} wrap align="end" testID="leads-filter-row">
      <OwnerPicker filters={filters} set={set} />
      <SourcePicker filters={filters} set={set} />
      <DestinationPicker filters={filters} set={set} />
      <Slot>
        <DateRangeField
          label="Wedding dates"
          value={filters.wedding}
          onChange={(wedding) => set({ wedding })}
          presets={WEDDING_PRESETS}
          sheetTitle="Wedding dates"
          testID="leads-filter-wedding"
        />
      </Slot>
      {activeFilterCount(filters) > 0 ? (
        <Button
          variant="ghost"
          size="sm"
          icon="x"
          onPress={() => onChange(NO_LEAD_FILTERS)}
          testID="leads-filter-clear"
        >
          Clear filters
        </Button>
      ) : null}
    </Row>
  );
}
