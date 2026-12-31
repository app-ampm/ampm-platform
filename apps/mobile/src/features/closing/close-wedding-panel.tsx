import { useState } from "react";

import { useClosingList } from "@ampm/api-client";
import { indiaDay, type ClosingList, type WeddingProjectStaffView } from "@ampm/core";
import { Button, Skeleton, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { AskLeaveSheet } from "./ask-leave-sheet";
import { CloseWeddingSheet, type LastStep } from "./close-wedding-sheet";
import { canAskFor } from "./closing-items";
import { closedFacts, closingLine, leftToClose } from "./closing.format";
import type { ListPermissions } from "./use-closing-permissions";

const TITLE = "Close this wedding";

export interface CloseWeddingPanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly may: ListPermissions;
  /** Starts closing it; left out where the reader can't, or it isn't over. */
  readonly onStart: (() => void) | undefined;
}

interface StepProps extends Pick<CloseWeddingPanelProps, "may"> {
  readonly list: ClosingList | undefined;
  readonly onStep: (step: LastStep) => void;
}

/** Once it is closed: since when, and what that means; a Super Admin can open it again. */
function ClosedPanel({ list, may, onStep }: StepProps) {
  return (
    <Panel title="This wedding is closed" testID="closing-closed">
      {list ? (
        <FactRows isNarrow items={closedFacts(list, indiaDay(new Date()))} />
      ) : (
        <Skeleton className="h-36 w-full rounded" />
      )}
      {may.canReopen ? (
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          onPress={() => onStep("reopen")}
          className="mt-2"
          testID="closing-reopen"
        >
          Open it again
        </Button>
      ) : null}
    </Panel>
  );
}

/** The last step itself: locked until everything is settled, and not there for whoever doesn't close it. */
function CloseButton({ isReady, may, onStep }: Omit<StepProps, "list"> & { isReady: boolean }) {
  if (!may.canClose) return null;
  if (isReady) {
    return (
      <Button size="lg" fullWidth onPress={() => onStep("close")} testID="closing-close">
        {TITLE}
      </Button>
    );
  }
  return (
    <Button
      variant="secondary"
      size="lg"
      fullWidth
      disabled
      accessibilityHint="Everything on the list has to be settled first"
      testID="closing-locked"
    >
      {TITLE}
    </Button>
  );
}

/** While it is being closed: how much is open, and leave to close with one of them open. */
function LeftPanel({ projectId, list, ...step }: StepProps & { readonly projectId: string }) {
  const { may } = step;
  const [isAsking, setAsking] = useState(false);
  const askable = list?.items.filter((item) => canAskFor(item, may.canSettle(item.key))) ?? [];
  const isReady = may.canClose && list !== undefined && list.settled === list.total;
  return (
    <Panel tone={isReady ? "ivory" : undefined} title={TITLE} testID="closing-left">
      <Text className="pb-2 text-md">{leftToClose(list, may, askable.length)}</Text>
      <Stack gap={2.5}>
        {askable.length > 0 ? (
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onPress={() => setAsking(true)}
            testID="closing-ask-open"
          >
            Ask to leave one open
          </Button>
        ) : null}
        <CloseButton isReady={isReady} {...step} />
      </Stack>
      <AskLeaveSheet
        projectId={projectId}
        items={askable}
        isOpen={isAsking}
        onClose={() => setAsking(false)}
      />
    </Panel>
  );
}

/** Before that: when closing it opens, or the way to start. */
function BeforePanel({ wedding, onStart }: Omit<CloseWeddingPanelProps, "may">) {
  return (
    <Panel tone={onStart ? "ivory" : undefined} title={TITLE} testID="closing-before">
      <Text className="text-md">{closingLine(wedding, indiaDay(new Date()))}</Text>
      {onStart ? (
        <Button size="lg" fullWidth onPress={onStart} className="mt-2" testID="closing-start">
          Start closing
        </Button>
      ) : null}
    </Panel>
  );
}

/**
 * Where a wedding is on its way to being closed, and the step that comes next (AClosing, D-427): on ivory once that is
 * the reader's to take. Close is locked until everything is settled.
 *
 *   <CloseWeddingPanel wedding={wedding} may={may.list} onStart={start} />
 */
export function CloseWeddingPanel({ wedding, may, onStart }: CloseWeddingPanelProps) {
  const [step, setStep] = useState<LastStep | null>(null);
  const list = useClosingList(wedding.id, { enabled: may.canRead }).data;
  const { id, status } = wedding;
  const steps = { list, may, onStep: setStep };
  return (
    <>
      {status === "closed" ? <ClosedPanel {...steps} /> : null}
      {status === "closure" ? <LeftPanel projectId={id} {...steps} /> : null}
      {status === "closed" || status === "closure" ? null : (
        <BeforePanel wedding={wedding} onStart={onStart} />
      )}
      <CloseWeddingSheet
        projectId={id}
        step={step}
        readUntil={list?.readUntil ?? ""}
        onClose={() => setStep(null)}
      />
    </>
  );
}
