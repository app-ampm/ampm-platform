import type { ReactNode } from "react";
import { View } from "react-native";

import { useStaffDestinations, type VerificationQueueFilters } from "@ampm/api-client";
import { hotelVerificationFieldGroup } from "@ampm/core";
import { FilterChip, Row, Select } from "@ampm/ui";

import { ANY } from "./hotel-catalogue-filters";
import { FIELD_GROUP_LABELS, FIELD_GROUPS } from "./verification-queue.format";

export interface VerificationQueueFilterRowProps {
  readonly filters: VerificationQueueFilters;
  readonly onChange: (filters: VerificationQueueFilters) => void;
}

function Slot({ children }: { readonly children: ReactNode }) {
  return <View className="min-w-40 flex-1 md:w-48 md:flex-none">{children}</View>;
}

const GROUP_OPTIONS = [
  { value: ANY, label: "Everything" },
  ...FIELD_GROUPS.map((group) => ({ value: group, label: FIELD_GROUP_LABELS[group] })),
];

function DestinationPicker({ filters, onChange }: VerificationQueueFilterRowProps) {
  const destinations = useStaffDestinations();
  const options = (destinations.data ?? []).map((d) => ({ value: d.id, label: d.name }));
  return (
    <Slot>
      <Select
        label="Destination"
        value={filters.destinationId ?? ANY}
        options={[{ value: ANY, label: "All destinations" }, ...options]}
        onChange={(value) => {
          const { destinationId: _drop, ...rest } = filters;
          onChange(value === ANY ? rest : { ...rest, destinationId: value });
        }}
        searchable
        sheetTitle="Destination"
        testID="queue-filter-destination"
      />
    </Slot>
  );
}

function GroupPicker({ filters, onChange }: VerificationQueueFilterRowProps) {
  return (
    <Slot>
      <Select
        label="What to check"
        value={filters.fieldGroup ?? ANY}
        options={GROUP_OPTIONS}
        onChange={(value) => {
          const { fieldGroup: _drop, ...rest } = filters;
          const group = hotelVerificationFieldGroup.safeParse(value);
          onChange(group.success ? { ...rest, fieldGroup: group.data } : rest);
        }}
        sheetTitle="What to check"
        testID="queue-filter-group"
      />
    </Slot>
  );
}

/** The queue's filters (TW-24): destination, what to check, and Show all beside them. */
export function VerificationQueueFilterRow(props: VerificationQueueFilterRowProps) {
  const { filters, onChange } = props;
  const all = filters.all === "true";
  return (
    <Row gap={3} align="end" wrap testID="queue-filter-row">
      <DestinationPicker {...props} />
      <GroupPicker {...props} />
      <FilterChip
        label="Show all"
        selected={all}
        icon={all ? "check" : undefined}
        onPress={() => {
          const { all: _drop, ...rest } = filters;
          onChange(all ? rest : { ...rest, all: "true" });
        }}
        className="self-end"
        testID="queue-filter-all"
      />
    </Row>
  );
}
