import { useState } from "react";

import { useMoveTask, useRemoveTask } from "@ampm/api-client";
import type { TaskDetail } from "@ampm/core";
import { Button, ConfirmSheet, Input, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { useKeptText } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";

import { taskMoveWords, VERB_DONE, VERB_STATUS, type TaskVerb } from "./task-moves";
import { tasksHref } from "./tasks.format";

const REASON_MAX = 1_000;

interface SheetProps {
  readonly task: Pick<TaskDetail, "id">;
  readonly open: boolean;
  readonly onClose: () => void;
}

function useStuck({ task: { id }, onClose }: SheetProps) {
  const [reason, setReason] = useKeptText(`task-stuck-${id}`);
  const [isMissing, setIsMissing] = useState(false);
  const move = useMoveTask();
  const change = useSheetChange(() => {
    setReason("");
    onClose();
  });
  const write = (text: string): void => {
    setReason(text);
    setIsMissing(false);
  };
  const submit = (): void => {
    const blockedReason = reason.trim();
    if (blockedReason === "") return setIsMissing(true);
    if (move.isPending) return;
    const said = { title: VERB_DONE.stick, tone: "info" } as const;
    change(move, { taskId: id, status: VERB_STATUS.stick, blockedReason }, () => said);
  };
  return { reason, write, isMissing, isPending: move.isPending, submit };
}

/** Asks what it is stuck on: whoever gave it out and whoever runs the wedding are told, so they can help. */
function StuckSheet(props: SheetProps) {
  const { open, onClose } = props;
  const { reason, write, isMissing, isPending, submit } = useStuck(props);
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title="What is it stuck on?"
      description="Whoever gave it out and whoever runs the wedding are told, so that they can help."
      confirmLabel="Say it’s stuck"
      cancelLabel="Not now"
      loading={isPending}
      onConfirm={submit}
      testID="task-stuck"
    >
      <Input
        label="What is in the way"
        placeholder="e.g. The hotel hasn’t sent the hall plan"
        value={reason}
        onChangeText={write}
        errorText={isMissing ? "Say what it is stuck on" : undefined}
        multiline
        required
        maxLength={REASON_MAX}
        testID="task-stuck-reason"
      />
    </ConfirmSheet>
  );
}

interface EndSheetProps extends Pick<SheetProps, "task" | "onClose"> {
  /** The move asked about; null while the sheet is closed. */
  readonly verb: "cancel" | "remove" | null;
}

/** Asks before a task is cancelled or taken off; taken off, its page closes. */
function EndSheet({ task: { id }, verb, onClose }: EndSheetProps) {
  const leave = useBackTo(tasksHref());
  const move = useMoveTask();
  const remove = useRemoveTask(id);
  const change = useSheetChange(onClose);
  const words = taskMoveWords(useLast(verb) ?? "cancel");
  const isPending = move.isPending || remove.isPending;
  const submit = (): void => {
    if (!verb || isPending) return;
    const said = { title: VERB_DONE[verb], tone: "success" } as const;
    if (verb === "cancel") {
      return change(move, { taskId: id, status: VERB_STATUS.cancel }, () => said);
    }
    change(remove, undefined, () => {
      leave();
      return said;
    });
  };
  return (
    <ConfirmSheet
      open={verb !== null}
      onClose={onClose}
      title={words.title}
      description={words.description}
      confirmLabel={words.confirm}
      cancelLabel="Keep it"
      destructive
      loading={isPending}
      onConfirm={submit}
      testID="task-end"
    />
  );
}

/** What each button here says; the page's heading has "Mark as done" and "Open it again". */
const BUTTONS = [
  { verb: "start", label: "Start it", variant: "secondary" },
  { verb: "stick", label: "It’s stuck", variant: "secondary" },
  { verb: "cancel", label: "Cancel it", variant: "link" },
  { verb: "remove", label: "Take it off", variant: "link" },
] as const;

/** What is said of where a task stands, before what can be done about it. */
const STANDING: Readonly<Record<TaskDetail["status"], string>> = {
  not_started: "Nobody has started it yet.",
  in_progress: "Someone is working on it.",
  blocked: "It can’t go on until what is in the way is settled.",
  completed: "It is done.",
  cancelled: "It is no longer needed.",
};

export interface TaskStandingProps {
  readonly task: TaskDetail;
  readonly moves: readonly TaskVerb[];
}

/**
 * Where a task stands and what can be done about it besides finishing it (permission-matrix §7): start it, say
 * it is stuck, cancel it, or take it off as a mistake before it is started. Nothing for someone who may do none.
 *
 *   <TaskStanding task={task} moves={rights.moves} />
 */
export function TaskStanding({ task, moves }: TaskStandingProps) {
  const [asked, setAsked] = useState<"stick" | "cancel" | "remove" | null>(null);
  const move = useMoveTask();
  const change = useSheetChange(() => undefined);
  const buttons = BUTTONS.filter(({ verb }) => moves.includes(verb));
  const close = (): void => setAsked(null);
  const start = (): void =>
    change(move, { taskId: task.id, status: VERB_STATUS.start }, () => ({
      title: VERB_DONE.start,
      tone: "success",
    }));
  return (
    <>
      {buttons.length > 0 ? (
        <Panel title="How is it going?" testID="task-standing">
          <Text className="text-md">{STANDING[task.status]}</Text>
          <Row gap={4.5} wrap className="gap-y-2">
            {buttons.map(({ verb, label, variant }) => (
              <Button
                key={verb}
                variant={variant}
                loading={verb === "start" && move.isPending}
                onPress={() => (verb === "start" ? start() : setAsked(verb))}
                testID={`task-${verb}`}
              >
                {label}
              </Button>
            ))}
          </Row>
        </Panel>
      ) : null}
      <StuckSheet task={task} open={asked === "stick"} onClose={close} />
      <EndSheet
        task={task}
        verb={asked === "cancel" || asked === "remove" ? asked : null}
        onClose={close}
      />
    </>
  );
}
