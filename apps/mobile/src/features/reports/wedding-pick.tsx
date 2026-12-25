import { View } from "react-native";

import type { ReportWeddings } from "@ampm/core";
import { Select } from "@ampm/ui";

import { weddingDays } from "@/features/weddings/weddings.format";

import { useWeddingChoices } from "./use-wedding-choices";

const EVERY = "every";

export interface WeddingPickProps {
  /** Which weddings there are to pick from. */
  readonly of: ReportWeddings;
  /** One wedding, or null for all of them. */
  readonly value: string | null;
  readonly onChange: (projectId: string | null) => void;
  /** `pill` in a row of picks; else a field of its own. */
  readonly look?: "pill" | undefined;
}

/**
 * One wedding of those a report is about. Nothing while there are fewer than two to pick from.
 *
 *   <WeddingPick of="current" value={projectId} onChange={setProjectId} />
 */
export function WeddingPick({ of, value, onChange, look }: WeddingPickProps) {
  const weddings = useWeddingChoices(of);
  if (weddings.length < 2) return null;
  const pick = (
    <Select
      look={look}
      label="Wedding"
      isOn={value !== null}
      sheetTitle="Which wedding?"
      searchable
      searchLabel="Search the weddings"
      noMatchesLabel="No wedding by that name"
      value={value ?? EVERY}
      options={[
        { value: EVERY, label: "Every wedding" },
        ...weddings.map((wedding) => ({
          value: wedding.id,
          label: wedding.name,
          description: weddingDays(wedding),
        })),
      ]}
      onChange={(next) => onChange(next === EVERY ? null : next)}
      testID="report-wedding"
    />
  );
  return look === "pill" ? pick : <View className="w-full md:w-64">{pick}</View>;
}
