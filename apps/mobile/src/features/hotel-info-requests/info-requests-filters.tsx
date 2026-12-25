import {
  hotelInfoRequestChase,
  hotelInfoRequestKind,
  hotelInfoRequestStatus,
  type HotelInfoRequestChase,
  type HotelInfoRequestKind,
  type HotelInfoRequestStatus,
} from "@ampm/core";
import { Button, FilterChip, Row, Sheet, Stack, Text, Toggle } from "@ampm/ui";

import {
  infoRequestChaseLabel,
  infoRequestKindLabel,
  infoRequestStatusLabel,
} from "./info-requests.format";

/** The list's filters: where a form stands, first form or update, what to chase, and the tests. */
export interface RequestFilters {
  readonly status: HotelInfoRequestStatus | null;
  readonly kind: HotelInfoRequestKind | null;
  readonly chase: HotelInfoRequestChase | null;
  readonly includeTests: boolean;
}

export const NO_REQUEST_FILTERS: RequestFilters = {
  status: null,
  kind: null,
  chase: null,
  includeTests: false,
};

/** Whether any filter narrows the list. */
export function isFiltered(filters: RequestFilters): boolean {
  return (
    filters.status !== null ||
    filters.kind !== null ||
    filters.chase !== null ||
    filters.includeTests
  );
}

type View = Pick<RequestFilters, "status" | "chase">;

interface RequestView {
  readonly key: string;
  readonly label: string;
  readonly view: View;
}

/** The board's quick views, each one status or one chase bucket the list already filters by. */
export const REQUEST_VIEWS: readonly RequestView[] = [
  { key: "all", label: "All", view: { status: null, chase: null } },
  { key: "to-read", label: "To read", view: { status: "submitted", chase: null } },
  { key: "with-hotel", label: "With the hotel", view: { status: "open", chase: null } },
  { key: "not-opened", label: "Not opened in a week", view: { status: null, chase: "no_code" } },
  { key: "in-list", label: "In the list", view: { status: "merged", chase: null } },
];

const isView = (filters: RequestFilters, view: View): boolean =>
  filters.status === view.status && filters.chase === view.chase;

/** The quick view the filters show, whatever else is on; undefined when they show something else. */
export const quickViewOf = (filters: RequestFilters): RequestView | undefined =>
  REQUEST_VIEWS.find(({ view }) => isView(filters, view));

/** How many filters are on that no quick view shows. */
export function hiddenFilters(filters: RequestFilters): number {
  const outside = quickViewOf(filters) ? [] : [filters.status, filters.chase];
  return [...outside, filters.kind, filters.includeTests || null].filter((value) => value !== null)
    .length;
}

export interface InfoRequestFiltersProps {
  readonly filters: RequestFilters;
  readonly onChange: (filters: RequestFilters) => void;
  /** Opens the sheet with every filter. */
  readonly onMore: () => void;
}

/**
 * The hotel forms' chips (Admin-Forms): the quick views, one at a time, then More filters, which says how
 * many more are on. The list has no counts, so the chips carry none.
 *
 *   <InfoRequestFilters filters={filters} onChange={setFilters} onMore={() => setMore(true)} />
 */
export function InfoRequestFilters({ filters, onChange, onMore }: InfoRequestFiltersProps) {
  const hidden = hiddenFilters(filters);
  return (
    <Row gap={2} wrap testID="requests-filters">
      {REQUEST_VIEWS.map(({ key, label, view }) => (
        <FilterChip
          key={key}
          kind="view"
          label={label}
          selected={isView(filters, view)}
          onPress={() => onChange({ ...filters, ...view })}
          testID={`requests-view-${key}`}
        />
      ))}
      <FilterChip
        kind="view"
        label="More filters"
        count={hidden > 0 ? hidden : undefined}
        selected={hidden > 0}
        onPress={onMore}
        testID="requests-more-filters"
      />
    </Row>
  );
}

interface ChipsProps<T extends string> {
  readonly label: string;
  readonly allLabel: string;
  readonly options: readonly T[];
  readonly optionLabel: (option: T) => string;
  readonly value: T | null;
  readonly onChange: (value: T | null) => void;
  readonly testID: string;
}

/** One filter: all of them and each option, one chosen at a time. */
function FilterChips<T extends string>(props: ChipsProps<T>) {
  const { label, allLabel, options, optionLabel, value, onChange, testID } = props;
  return (
    <Stack gap={2}>
      <Text variant="label">{label}</Text>
      <Row gap={2} wrap testID={testID}>
        <FilterChip
          label={allLabel}
          selected={value === null}
          onPress={() => onChange(null)}
          testID={`${testID}-all`}
        />
        {options.map((option) => (
          <FilterChip
            key={option}
            label={optionLabel(option)}
            selected={value === option}
            onPress={() => onChange(option)}
            testID={`${testID}-${option}`}
          />
        ))}
      </Row>
    </Stack>
  );
}

export interface InfoRequestFilterSheetProps {
  readonly open: boolean;
  readonly filters: RequestFilters;
  readonly onChange: (filters: RequestFilters) => void;
  readonly onClose: () => void;
  /** The test forms switch: the Super Admin's alone. */
  readonly showTests: boolean;
}

/**
 * Every filter of the hotel forms (D-188 §7): where they stand, first form or update, what to chase, and,
 * for the Super Admin, the tests, which are left out by default. Each choice applies at once.
 *
 *   <InfoRequestFilterSheet open={more} filters={filters} onChange={setFilters} onClose={close} showTests />
 */
export function InfoRequestFilterSheet({
  open,
  filters,
  onChange,
  onClose,
  showTests,
}: InfoRequestFilterSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filter the forms"
      size="full"
      asksBeforeClosing={false}
      testID="requests-filter-sheet"
      footer={
        <Button fullWidth onPress={onClose} testID="requests-filter-done">
          Show them
        </Button>
      }
    >
      <Stack gap={5}>
        <FilterChips
          label="Where it stands"
          allLabel="All"
          options={hotelInfoRequestStatus.options}
          optionLabel={infoRequestStatusLabel}
          value={filters.status}
          onChange={(status) => onChange({ ...filters, status })}
          testID="requests-status"
        />
        <FilterChips
          label="First form or an update"
          allLabel="Both"
          options={hotelInfoRequestKind.options}
          optionLabel={infoRequestKindLabel}
          value={filters.kind}
          onChange={(kind) => onChange({ ...filters, kind })}
          testID="requests-kind"
        />
        <FilterChips
          label="To chase"
          allLabel="Everything"
          options={hotelInfoRequestChase.options}
          optionLabel={infoRequestChaseLabel}
          value={filters.chase}
          onChange={(chase) => onChange({ ...filters, chase })}
          testID="requests-chase"
        />
        {showTests ? (
          <Toggle
            label="Show the tests too"
            value={filters.includeTests}
            onValueChange={(includeTests) => onChange({ ...filters, includeTests })}
            testID="requests-tests"
          />
        ) : null}
      </Stack>
    </Sheet>
  );
}
