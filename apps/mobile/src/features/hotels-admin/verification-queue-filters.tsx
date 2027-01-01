import { useStaffDestinations, type VerificationQueueFilters } from "@ampm/api-client";
import { hotelVerificationFieldGroup } from "@ampm/core";
import { FilterChip, Select, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";

import { ANY } from "./hotel-catalogue-filters";
import { FIELD_GROUP_LABELS, FIELD_GROUPS } from "./verification-queue.format";

export interface VerificationQueueFilterRowProps {
  readonly filters: VerificationQueueFilters;
  readonly onChange: (filters: VerificationQueueFilters) => void;
}

const GROUP_OPTIONS = [
  { value: ANY, label: "Everything" },
  ...FIELD_GROUPS.map((group) => ({ value: group, label: FIELD_GROUP_LABELS[group] })),
];

function PlacePicker({ filters, onChange }: VerificationQueueFilterRowProps) {
  const destinations = useStaffDestinations().data ?? [];
  return (
    <Select
      look="pill"
      label="Place"
      isOn={filters.destinationId !== undefined}
      value={filters.destinationId ?? ANY}
      options={[
        { value: ANY, label: "All" },
        ...destinations.map(({ id, name }) => ({ value: id, label: name })),
      ]}
      onChange={(value) => {
        const { destinationId: _drop, ...rest } = filters;
        onChange(value === ANY ? rest : { ...rest, destinationId: value });
      }}
      searchable
      sheetTitle="Place"
      testID="queue-filter-destination"
    />
  );
}

function GroupPicker({ filters, onChange }: VerificationQueueFilterRowProps) {
  return (
    <Select
      look="pill"
      label="What"
      isOn={filters.fieldGroup !== undefined}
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
  );
}

function ShowAll({ filters, onChange }: VerificationQueueFilterRowProps) {
  const isAll = filters.all === "true";
  return (
    <FilterChip
      label="Show all"
      selected={isAll}
      onPress={() => {
        const { all: _drop, ...rest } = filters;
        onChange(isAll ? rest : { ...rest, all: "true" });
      }}
      testID="queue-filter-all"
    />
  );
}

/** What narrows the checks (TW-24): the place, what is to be checked, and every check instead of the old ones. */
export function VerificationQueueFilterRow(props: VerificationQueueFilterRowProps) {
  return (
    <ListTools isRolling={!useLayoutAt("md")} testID="queue-filter-row">
      <PlacePicker {...props} />
      <GroupPicker {...props} />
      <ShowAll {...props} />
    </ListTools>
  );
}
