import { use, type ReactNode } from "react";
import { View } from "react-native";

import { useStaffDestinations, type VerificationQueueFilters } from "@ampm/api-client";
import { hotelVerificationFieldGroup } from "@ampm/core";
import { FilterChip, Row, Select } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { TeamLookContext } from "@/navigation/team-look";

import { ANY } from "./hotel-catalogue-filters";
import { FIELD_GROUP_LABELS, FIELD_GROUPS } from "./verification-queue.format";

export interface VerificationQueueFilterRowProps {
  readonly filters: VerificationQueueFilters;
  readonly onChange: (filters: VerificationQueueFilters) => void;
}

/** A box of its own before the team's new look, where a pill takes the room it needs. */
function Slot({ children }: { readonly children: ReactNode }) {
  const isPill = use(TeamLookContext) !== null;
  if (isPill) return children;
  return <View className="min-w-40 flex-1 md:w-48 md:flex-none">{children}</View>;
}

const GROUP_OPTIONS = [
  { value: ANY, label: "Everything" },
  ...FIELD_GROUPS.map((group) => ({ value: group, label: FIELD_GROUP_LABELS[group] })),
];

function DestinationPicker({ filters, onChange }: VerificationQueueFilterRowProps) {
  const destinations = useStaffDestinations();
  const options = (destinations.data ?? []).map((d) => ({ value: d.id, label: d.name }));
  const isPill = use(TeamLookContext) !== null;
  return (
    <Slot>
      <Select
        {...(isPill
          ? { look: "pill", label: "Place", isOn: filters.destinationId !== undefined }
          : { label: "Destination" })}
        value={filters.destinationId ?? ANY}
        options={[{ value: ANY, label: isPill ? "All" : "All destinations" }, ...options]}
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
  const isPill = use(TeamLookContext) !== null;
  return (
    <Slot>
      <Select
        {...(isPill
          ? { look: "pill", label: "What", isOn: filters.fieldGroup !== undefined }
          : { label: "What to check" })}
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

function ShowAll({ filters, onChange }: VerificationQueueFilterRowProps) {
  const isInRow = use(TeamLookContext) !== null;
  const all = filters.all === "true";
  return (
    <FilterChip
      label="Show all"
      kind={isInRow ? "filter" : "view"}
      selected={all}
      icon={all && !isInRow ? "check" : undefined}
      onPress={() => {
        const { all: _drop, ...rest } = filters;
        onChange(all ? rest : { ...rest, all: "true" });
      }}
      className={isInRow ? "self-center" : "self-end"}
      testID="queue-filter-all"
    />
  );
}

/**
 * The queue's filters (TW-24): destination, what to check, and Show all beside them; the row of tools of the team's new
 * look, or two boxes and a chip before it.
 */
export function VerificationQueueFilterRow(props: VerificationQueueFilterRowProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const tools = (
    <>
      <DestinationPicker {...props} />
      <GroupPicker {...props} />
      <ShowAll {...props} />
    </>
  );
  if (isNewLook) return <ListTools testID="queue-filter-row">{tools}</ListTools>;
  return (
    <Row gap={3} align="end" wrap testID="queue-filter-row">
      {tools}
    </Row>
  );
}
