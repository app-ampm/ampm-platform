import { formatDay, type GuestFunction } from "@ampm/core";
import { FilterChip, Row } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

export interface FunctionPicksProps {
  readonly functions: readonly GuestFunction[];
  readonly picked: readonly string[];
  readonly onChange: (picked: readonly string[]) => void;
  /** Before each function's id: "ask" makes "ask-<id>". */
  readonly testID: string;
}

/**
 * The wedding's functions as chips to tick, each in its own colour once ticked.
 *
 *   <FunctionPicks functions={options.functions} picked={ids} onChange={setIds} testID="ask" />
 */
export function FunctionPicks({ functions, picked, onChange, testID }: FunctionPicksProps) {
  const toggle = (id: string): void =>
    onChange(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id]);
  return (
    <Row gap={2} wrap>
      {functions.map(({ id, name, kind, date }) => (
        <FilterChip
          key={id}
          kind="filter"
          of={functionLook({ key: kind }).colour}
          label={name}
          accessibilityLabel={`${name}, ${formatDay(date)}`}
          selected={picked.includes(id)}
          onPress={() => toggle(id)}
          testID={`${testID}-${id}`}
        />
      ))}
    </Row>
  );
}
