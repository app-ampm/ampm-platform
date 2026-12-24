import { FilterChip, Row, Stack, Text } from "@ampm/ui";

import type { AboutChoice } from "./ask.format";

export interface AboutFieldProps {
  readonly label: string;
  readonly choices: readonly AboutChoice[];
  /** Null while it is about nothing in particular. */
  readonly chosenKey: string | null;
  /** One pressed again is let go. */
  readonly onToggle: (key: string) => void;
}

/**
 * What a request is about: one function, or the hotel, the guests or the money; or none of them.
 *
 *   <AboutField label="What’s it about?" choices={aboutChoices(functions)} chosenKey={key} onToggle={toggle} />
 */
export function AboutField({ label, choices, chosenKey, onToggle }: AboutFieldProps) {
  return (
    <Stack gap={2}>
      <Text variant="label">{label}</Text>
      <Row gap={2} wrap role="group" aria-label={label}>
        {choices.map(({ key, label: name, of }) => (
          <FilterChip
            key={key}
            label={name}
            of={of}
            selected={key === chosenKey}
            onPress={() => onToggle(key)}
            testID={`request-about-${key}`}
          />
        ))}
      </Row>
    </Stack>
  );
}
