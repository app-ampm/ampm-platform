import { View } from "react-native";

import type { HouseholdOptions } from "@ampm/core";
import { Button, Row, Select, type SelectOption } from "@ampm/ui";

import {
  ANY,
  guestFilterCount,
  NO_GUEST_FILTERS,
  type GuestFilters,
  type GuestSort,
} from "./guest-filters";
import { FOOD_WORDS, optionsOf, SOURCE_WORDS } from "./guests.format";
import { ANSWER_WORDS } from "./replies.format";
import { useGuestPermissions } from "./use-guest-permissions";
import type { GuestsState } from "./use-guests-state";

const SORTS: readonly SelectOption<GuestSort>[] = [
  { value: "name", label: "Name" },
  { value: "household", label: "Household" },
];

interface FilterSelectProps<Value extends string> {
  readonly label: string;
  readonly value: Value;
  readonly options: readonly SelectOption<Value>[];
  readonly onChange: (value: Value) => void;
  readonly testID: string;
}

function FilterSelect<Value extends string>(props: FilterSelectProps<Value>) {
  return (
    <View className="min-w-36 flex-1 md:w-48 md:flex-none">
      <Select {...props} />
    </View>
  );
}

const withAny = <Value extends string>(options: readonly SelectOption<Value>[]) => [
  { value: ANY, label: "Any" } as const,
  ...options,
];

export interface GuestsFilterRowProps {
  readonly state: GuestsState;
  /** The groups and the functions of the wedding shown; undefined over many weddings. */
  readonly options: HouseholdOptions | undefined;
}

type PartProps = GuestsFilterRowProps & {
  readonly change: (next: Partial<GuestFilters>) => void;
};

/** What only one wedding can be asked: a group, and a function of its own. */
function OneWeddingFilters({ state, options, change }: PartProps) {
  const { tier, functionId } = state.filters;
  const { tiers = [], functions = [] } = options ?? {};
  return (
    <>
      {tiers.length > 0 ? (
        <FilterSelect
          label="Group"
          value={tier}
          options={withAny(tiers.map((name) => ({ value: name, label: name })))}
          onChange={(next) => change({ tier: next })}
          testID="guests-filter-tier"
        />
      ) : null}
      {functions.length > 0 ? (
        <FilterSelect
          label="Asked to"
          value={functionId}
          options={withAny(functions.map(({ id, name }) => ({ value: id, label: name })))}
          onChange={(next) => change({ functionId: next })}
          testID="guests-filter-function"
        />
      ) : null}
    </>
  );
}

/** What they answered: for the function chosen, or for any of them. */
function AnswerFilter({ state, change }: Omit<PartProps, "options">) {
  const { replies } = useGuestPermissions();
  if (!replies.canRead) return null;
  return (
    <FilterSelect
      label="Answer"
      value={state.filters.attendance}
      options={withAny(optionsOf(ANSWER_WORDS))}
      onChange={(attendance) => change({ attendance })}
      testID="guests-filter-answer"
    />
  );
}

function ClearFilters({ state }: Pick<GuestsFilterRowProps, "state">) {
  if (guestFilterCount(state.filters) === 0) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      icon="x"
      onPress={() => state.setFilters(NO_GUEST_FILTERS)}
      testID="guests-filter-clear"
    >
      Clear filters
    </Button>
  );
}

/**
 * The list's filters (TW-50): the group, a function, what they answered, the food, where the guest came from; and the order they are in.
 * They wrap on a phone.
 *
 *   <GuestsFilterRow state={state} options={options} />
 */
export function GuestsFilterRow({ state, options }: GuestsFilterRowProps) {
  const { filters, setFilters, sort, setSort } = state;
  const change = (next: Partial<GuestFilters>): void => setFilters({ ...filters, ...next });
  return (
    <Row gap={3} wrap align="end" testID="guests-filter-row">
      <OneWeddingFilters state={state} options={options} change={change} />
      <AnswerFilter state={state} change={change} />
      <FilterSelect
        label="Food"
        value={filters.food}
        options={withAny(optionsOf(FOOD_WORDS))}
        onChange={(food) => change({ food })}
        testID="guests-filter-food"
      />
      <FilterSelect
        label="Came from"
        value={filters.source}
        options={withAny(optionsOf(SOURCE_WORDS))}
        onChange={(source) => change({ source })}
        testID="guests-filter-source"
      />
      <FilterSelect
        label="In order of"
        value={sort}
        options={SORTS}
        onChange={setSort}
        testID="guests-sort"
      />
      <ClearFilters state={state} />
    </Row>
  );
}
