import { View } from "react-native";

import { DateRangeField, FilterChip, Row, Select, type DateRange } from "@ampm/ui";

import {
  ANYONE,
  AUDIT_VIEWS,
  auditPersonOptions,
  type AuditPeople,
  type AuditView,
} from "./audit-log.format";

/** What the history is narrowed to: what was done, by whom and when. */
export interface AuditNarrowing {
  readonly view: AuditView;
  /** The person's id, or null for anyone. */
  readonly person: string | null;
  readonly range: DateRange;
}

export const WHOLE_HISTORY: AuditNarrowing = { view: "everything", person: null, range: {} };

export interface AuditFiltersProps {
  readonly value: AuditNarrowing;
  readonly people: AuditPeople;
  readonly onChange: (patch: Partial<AuditNarrowing>) => void;
}

const VIEW_OPTIONS = AUDIT_VIEWS.map(({ view, label }) => ({ value: view, label }));

function ViewChips({ value, onChange }: Pick<AuditFiltersProps, "value" | "onChange">) {
  return (
    <Row gap={2} wrap className="min-w-0 xl:flex-1" testID="audit-action">
      {AUDIT_VIEWS.map(({ view, label }) => (
        <FilterChip
          key={view}
          label={label}
          selected={value.view === view}
          onPress={() => onChange({ view })}
          testID={`audit-action-option-${view}`}
        />
      ))}
    </Row>
  );
}

/**
 * What the history is narrowed by (Admin-History, D-267): what they did as chips, then who and when, beside
 * the chips once there is room and under them until then.
 *
 *   <AuditFilters value={narrowing} people={people} onChange={patch} />
 */
export function AuditFilters({ value, people, onChange }: AuditFiltersProps) {
  return (
    <View className="gap-3 xl:flex-row xl:items-end xl:gap-4" testID="audit-filters">
      <ViewChips value={value} onChange={onChange} />
      <View className="gap-3 md:flex-row xl:shrink-0">
        <Select
          label="Who"
          value={value.person ?? ANYONE}
          options={auditPersonOptions(people, value.person)}
          onChange={(person) => onChange({ person: person === ANYONE ? null : person })}
          searchable
          searchLabel="Search your team"
          noMatchesLabel="Nobody by that name."
          className="md:w-56"
          testID="audit-person"
        />
        <DateRangeField
          label="Dates"
          value={value.range}
          onChange={(range) => onChange({ range })}
          className="md:w-56"
          testID="audit-range"
        />
      </View>
    </View>
  );
}

/**
 * The same in the team's new look, as pills in the row under the title: what they did, who and when.
 *
 *   <AuditPicks value={narrowing} people={people} onChange={patch} />
 */
export function AuditPicks({ value, people, onChange }: AuditFiltersProps) {
  return (
    <>
      <Select
        look="pill"
        label="Show"
        value={value.view}
        isOn={value.view !== WHOLE_HISTORY.view}
        options={VIEW_OPTIONS}
        onChange={(view) => onChange({ view })}
        sheetTitle="What they did"
        testID="audit-action"
      />
      <Select
        look="pill"
        label="Who"
        value={value.person ?? ANYONE}
        isOn={value.person !== null}
        options={auditPersonOptions(people, value.person)}
        onChange={(person) => onChange({ person: person === ANYONE ? null : person })}
        searchable
        searchLabel="Search your team"
        noMatchesLabel="Nobody by that name."
        testID="audit-person"
      />
      <DateRangeField
        look="pill"
        label="Dates"
        value={value.range}
        onChange={(range) => onChange({ range })}
        testID="audit-range"
      />
    </>
  );
}
