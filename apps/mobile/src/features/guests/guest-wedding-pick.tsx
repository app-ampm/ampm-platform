import { Select } from "@ampm/ui";

import { weddingDays } from "@/features/weddings/weddings.format";

import type { GuestWeddings } from "./use-guest-weddings";

const EVERY = "every";

export interface GuestWeddingPickProps {
  readonly weddings: GuestWeddings;
  /** One wedding, or null for all of them. */
  readonly value: string | null;
  readonly onChange: (projectId: string | null) => void;
  /** Leaves out "All my weddings", for a page about one of them. */
  readonly isOneOnly?: boolean | undefined;
  readonly errorText?: string | undefined;
  /** `line`: quiet words over a page's title; a field of a form otherwise. */
  readonly look?: "line" | undefined;
  readonly className?: string | undefined;
}

/**
 * Whose wedding the guests are of (Admin-Guests). Nothing while there is only one to choose.
 *
 *   <GuestWeddingPick look="line" weddings={weddings} value={projectId} onChange={setWedding} />
 */
export function GuestWeddingPick(props: GuestWeddingPickProps) {
  const { weddings, value, onChange, isOneOnly = false, errorText, look, className } = props;
  if (weddings.items.length < 2) return null;
  const every = { value: EVERY, label: "All my weddings" };
  const chosen = weddings.items.find(({ id }) => id === value);
  return (
    <Select
      look={look}
      label="Wedding"
      valueText={chosen && `${chosen.name}, ${weddingDays(chosen)}`}
      sheetTitle="Which wedding?"
      searchable
      searchLabel="Search the weddings"
      noMatchesLabel="No wedding by that name"
      placeholder="Choose the wedding"
      value={value ?? (isOneOnly ? null : EVERY)}
      options={[
        ...(isOneOnly ? [] : [every]),
        ...weddings.items.map((wedding) => ({
          value: wedding.id,
          label: wedding.name,
          description: weddingDays(wedding),
        })),
      ]}
      onChange={(next) => onChange(next === EVERY ? null : next)}
      errorText={errorText}
      className={className}
      testID="guests-wedding"
    />
  );
}
