import type { ReactNode } from "react";

import { Button, Row } from "@ampm/ui";

import { statusWords } from "./consultancy-admin.format";

/**
 * A record's status moves as a row of buttons, shared by the staff sections, each named by the status
 * it moves to ("Confirmed", "Cancelled") unless `label` says otherwise, and by its record for a screen
 * reader (`of`: "Done: Advance payment"), since every row on the page has the same words. Callers list the step forward
 * first (confirm, complete, done, send): it is the lined button,
 * and the rest (cancel) are links beside it, so the screen's one gold action stays free. When the set holds
 * no step forward (`hasForward` false: a contract_signed milestone still waiting for its contract),
 * every one is a link, so a lone "Cancelled" never looks like the way on. An empty set (a
 * terminal record) renders nothing, its `children` (what else can be done with it) included. The API still enforces role and legality, so a denied move
 * surfaces as a toast.
 */
export function TransitionRow<S extends string>({
  of,
  nexts,
  pending,
  onMove,
  label,
  hasForward = true,
  children,
}: {
  /** The record the moves are for, in words: "the visit on 20 Nov 2026". */
  readonly of?: string;
  readonly nexts: readonly S[];
  readonly pending: boolean;
  readonly onMove: (status: S) => void;
  readonly label?: (status: S) => string;
  readonly hasForward?: boolean;
  /** More to do with the record, after its moves. */
  readonly children?: ReactNode;
}) {
  if (nexts.length === 0) return null;
  const words = label ?? statusWords;
  return (
    <Row gap={2.5} wrap align="center">
      {nexts.map((status, index) => (
        <Button
          key={status}
          variant={hasForward && index === 0 ? "secondary" : "link"}
          size="sm"
          loading={pending}
          onPress={() => onMove(status)}
          accessibilityLabel={of ? `${words(status)}: ${of}` : undefined}
        >
          {words(status)}
        </Button>
      ))}
      {children}
    </Row>
  );
}
