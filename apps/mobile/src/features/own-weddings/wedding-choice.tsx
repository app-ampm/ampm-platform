import type { ClientWeddingView } from "@ampm/core";
import { FilterChip, ScrollRow } from "@ampm/ui";

export interface WeddingChoiceProps {
  readonly weddings: readonly ClientWeddingView[];
  readonly chosenId: string;
  readonly onChoose: (projectId: string) => void;
}

/** Which wedding the page is about, for the few families on more than one; nothing for the rest. */
export function WeddingChoice({ weddings, chosenId, onChoose }: WeddingChoiceProps) {
  if (weddings.length < 2) return null;
  return (
    <ScrollRow
      bleeds
      className="md:mx-0"
      accessibilityLabel="Your weddings"
      testID="wedding-choice"
    >
      {weddings.map(({ id, name }) => (
        <FilterChip
          key={id}
          label={name}
          selected={id === chosenId}
          onPress={() => onChoose(id)}
          testID={`wedding-choice-${id}`}
        />
      ))}
    </ScrollRow>
  );
}
