import { useState } from "react";

import { useClosingList } from "@ampm/api-client";
import { indiaDay, type WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { PartHeading, type PartHeadingProps } from "@/features/shown-versions/part-heading";

import { CloseWeddingSheet, type LastStep } from "./close-wedding-sheet";
import { closingLine } from "./closing.format";
import type { ListPermissions } from "./use-closing-permissions";

export interface ClosingHeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly may: ListPermissions;
  /** Starts closing it; left out where the reader can't, or it isn't over. */
  readonly onStart: (() => void) | undefined;
}

type Add = NonNullable<PartHeadingProps["add"]>;

/** The page's one gold button: start closing, close, or open again. Close is locked until everything is settled. */
function lastButton(
  { may, onStart }: Omit<ClosingHeadingProps, "wedding">,
  isSettled: boolean,
  ask: (step: LastStep) => void,
): { readonly add?: Add; readonly isLocked: boolean } {
  const isLocked = may.canClose && !isSettled;
  if (onStart) {
    const start = { label: "Start closing", icon: "check", onPress: onStart } as const;
    return { add: { ...start, testID: "closing-start" }, isLocked };
  }
  if (may.canReopen) {
    const again = { label: "Open it again", icon: "refresh", isQuiet: true } as const;
    return { add: { ...again, onPress: () => ask("reopen"), testID: "closing-reopen" }, isLocked };
  }
  if (!may.canClose || isLocked) return { isLocked };
  const close = { label: "Close this wedding", icon: "check" } as const;
  return { add: { ...close, onPress: () => ask("close"), testID: "closing-close" }, isLocked };
}

/**
 * The page's name, where the wedding is on its way to being closed, and the step that comes next (Admin-Closing, D-427).
 *
 *   <ClosingHeading wedding={wedding} may={may.list} onStart={start} />
 */
export function ClosingHeading({ wedding, may, onStart }: ClosingHeadingProps) {
  const [step, setStep] = useState<LastStep | null>(null);
  const list = useClosingList(wedding.id, { enabled: may.canRead }).data;
  const isSettled = list !== undefined && list.settled === list.total;
  const { add, isLocked } = lastButton({ may, onStart }, isSettled, setStep);
  return (
    <>
      <PartHeading
        title="Closing"
        standing={closingLine(wedding, indiaDay(new Date()))}
        add={add}
        beside={
          isLocked ? (
            <Button
              variant="secondary"
              icon="lock"
              disabled
              accessibilityHint="Everything on the list has to be settled first"
              testID="closing-locked"
            >
              Close this wedding
            </Button>
          ) : null
        }
      />
      <CloseWeddingSheet
        projectId={wedding.id}
        step={step}
        readUntil={list?.readUntil ?? ""}
        onClose={() => setStep(null)}
      />
    </>
  );
}
