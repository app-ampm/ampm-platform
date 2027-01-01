import { DateRangeField, Select, type DateRange } from "@ampm/ui";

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

export interface AuditPicksProps {
  readonly value: AuditNarrowing;
  readonly people: AuditPeople;
  readonly onChange: (patch: Partial<AuditNarrowing>) => void;
}

const VIEW_OPTIONS = AUDIT_VIEWS.map(({ view, label }) => ({ value: view, label }));

/**
 * What the history is narrowed by, as pills in the row under the title (AHistory): what they did, who and when.
 *
 *   <AuditPicks value={narrowing} people={people} onChange={patch} />
 */
export function AuditPicks({ value, people, onChange }: AuditPicksProps) {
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
