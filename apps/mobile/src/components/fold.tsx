import { useState, type ReactNode } from "react";

import { Button, Row, Stack } from "@ampm/ui";

export interface FoldProps {
  /** What is folded away: "9 done", "Two put away". */
  readonly label: string;
  /** Drawn once somebody asks for it. */
  readonly children: ReactNode;
  readonly testID: string;
}

/**
 * Part of a list that is settled, out of the way behind a small button until somebody asks for it.
 *
 *   <Fold label="9 done" testID="done-checks"><Rows of={done} /></Fold>
 */
export function Fold({ label, children, testID }: FoldProps) {
  const [isOpen, setOpen] = useState(false);
  return (
    <Stack gap={3.5}>
      <Row>
        <Button
          variant="night"
          size="sm"
          iconEnd={isOpen ? "chevron-up" : "chevron-down"}
          aria-expanded={isOpen}
          onPress={() => setOpen(!isOpen)}
          testID={testID}
        >
          {label}
        </Button>
      </Row>
      {isOpen ? children : null}
    </Stack>
  );
}
