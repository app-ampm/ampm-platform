import type { DayFunction, IncidentCategory, IncidentSeverity } from "@ampm/core";
import { ChoiceTiles, Select } from "@ampm/ui";

import { placeOptions } from "@/features/wedding-day/place-choice";

import { REPORT_LABELS } from "./incident-form";
import { CATEGORY_TILES, SEVERITY_TILES, SEVERITY_WORDS } from "./incidents.format";

const THREE = { base: 3, md: 3, lg: 3 } as const;
const FOUR = { base: 4, md: 4, lg: 4 } as const;

interface AboutDraft {
  readonly category: IncidentCategory | null;
  readonly severity: IncidentSeverity;
}

export interface AboutFieldsProps {
  readonly draft: AboutDraft;
  readonly onChange: (next: Partial<AboutDraft>) => void;
  readonly errorText?: string | undefined;
}

/**
 * What an incident is about and how bad it is, each a press (Team-Incident), with who hears of one as bad as that.
 *
 *   <AboutFields draft={draft} onChange={patch} errorText={errors.category} />
 */
export function AboutFields({ draft, onChange, errorText }: AboutFieldsProps) {
  return (
    <>
      <ChoiceTiles
        label={REPORT_LABELS.category}
        required
        columns={THREE}
        tiles={CATEGORY_TILES}
        value={draft.category}
        onChange={(category) => onChange({ category })}
        errorText={errorText}
        testID="incident-about"
      />
      <ChoiceTiles
        label="How bad is it?"
        columns={FOUR}
        tiles={SEVERITY_TILES}
        value={draft.severity}
        onChange={(severity) => onChange({ severity })}
        helpText={SEVERITY_WORDS[draft.severity]}
        testID="incident-bad"
      />
    </>
  );
}

export interface PlaceFieldProps {
  readonly functions: readonly DayFunction[];
  readonly place: string;
  readonly onChange: (place: string) => void;
}

/** At which function it is, or at none. */
export const PlaceField = ({ functions, place, onChange }: PlaceFieldProps) => (
  <Select
    label="Where"
    value={place}
    options={placeOptions(functions)}
    onChange={onChange}
    testID="incident-place"
  />
);
