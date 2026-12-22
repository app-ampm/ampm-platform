import { InternalPanel, Stack } from "@ampm/ui";

import { FormDateInput, FormInput } from "./consultancy-admin.form-widgets";

/** A visit as its form holds it: the day, and the two notes only AMPM reads. */
export interface VisitDraft {
  readonly date: string;
  readonly attendees: string;
  readonly outcome: string;
}

/** What was typed, or null for an empty note. */
export const noteOrNull = (text: string): string | null => text.trim() || null;

interface VisitFieldsProps {
  readonly draft: VisitDraft;
  readonly set: (patch: Partial<VisitDraft>) => void;
  /** How it went is asked only once the visit exists. */
  readonly hasOutcome?: boolean;
}

/** A visit's day and, in the internal panel, who comes and how it went. */
export function VisitFields(props: VisitFieldsProps) {
  return (
    <>
      <FormDateInput
        label="Date"
        field="visit date"
        required
        testID="visit-date"
        value={props.draft.date}
        onChange={(date) => props.set({ date })}
      />
      <VisitNotes {...props} />
    </>
  );
}

/** What a client never reads: so in the internal panel. */
function VisitNotes({ draft, set, hasOutcome = false }: VisitFieldsProps) {
  return (
    <InternalPanel testID="visit-form-internal">
      <Stack gap={4}>
        <FormInput
          label="Attendees"
          multiline
          testID="visit-attendees"
          value={draft.attendees}
          onChangeText={(attendees) => set({ attendees })}
          placeholder="e.g. Couple, planner, hotel GM"
          helpText="Optional"
        />
        {hasOutcome ? (
          <FormInput
            label="How it went"
            multiline
            testID="visit-outcome"
            value={draft.outcome}
            onChangeText={(outcome) => set({ outcome })}
            placeholder="e.g. They liked the lawn. The hotel will hold 40 rooms."
            helpText="Optional. Write it before you mark the visit completed."
          />
        ) : null}
      </Stack>
    </InternalPanel>
  );
}
