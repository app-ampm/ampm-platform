import { useState, type ReactNode } from "react";

import { Button, Row, Stack } from "@ampm/ui";

export interface PutAwayFoldProps {
  readonly count: number;
  /** Those put away, drawn once somebody asks for them. */
  readonly children: ReactNode;
}

/**
 * Those put away, out of the way until somebody asks for them; nothing while there are none.
 *
 *   <PutAwayFold count={away.length}><Cards designs={away} /></PutAwayFold>
 */
export function PutAwayFold({ count, children }: PutAwayFoldProps) {
  const [isOpen, setOpen] = useState(false);
  if (count === 0) return null;
  return (
    <Stack gap={3.5}>
      <Row>
        <Button
          variant="night"
          size="sm"
          iconEnd={isOpen ? "chevron-up" : "chevron-down"}
          aria-expanded={isOpen}
          onPress={() => setOpen(!isOpen)}
          testID="put-away"
        >
          {count === 1 ? "One put away" : `${count} put away`}
        </Button>
      </Row>
      {isOpen ? children : null}
    </Stack>
  );
}
