import { useRemoveCue, useSendRunOfShow } from "@ampm/api-client";
import type { Cue, FunctionRunOfShow } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { sendWords, sheetNews } from "./run-of-show.format";

interface ConfirmProps<Target> {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: Target | null;
  readonly onClose: () => void;
}

/**
 * Send the sheet to the crew as its next version, once more is asked: everybody who reads it is told.
 *
 *   <SendSheet projectId={projectId} target={entry} onClose={close} />
 */
export function SendSheet({ projectId, target, onClose }: ConfirmProps<FunctionRunOfShow>) {
  const send = useSendRunOfShow(projectId);
  const change = useSheetChange(onClose);
  const shown = useLast(target);
  const version = shown ? sheetNews(shown).next : 1;
  const submit = (): void => {
    if (!target || send.isPending) return;
    const said = () => ({ title: `The crew has version ${version}`, tone: "success" }) as const;
    change(send, target.function.id, said);
  };
  return (
    <ConfirmSheet
      open={target !== null}
      onClose={onClose}
      title={`Send version ${version} to the crew?`}
      description={shown ? sendWords(shown) : ""}
      confirmLabel="Send it"
      cancelLabel="Not yet"
      loading={send.isPending}
      onConfirm={submit}
      testID="run-of-show-send"
    />
  );
}

/**
 * Take a moment off the sheet, once more is asked.
 *
 *   <RemoveCueSheet projectId={projectId} target={cue} onClose={close} />
 */
export function RemoveCueSheet({ projectId, target, onClose }: ConfirmProps<Cue>) {
  const remove = useRemoveCue(projectId);
  const change = useSheetChange(onClose);
  const title = useLast(target)?.title ?? "this";
  const submit = (): void => {
    if (!target || remove.isPending) return;
    change(remove, target.id, () => ({ title: `${title} is off the sheet`, tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={target !== null}
      onClose={onClose}
      title={`Take off ${title}?`}
      description="The crew still has it on the version they were sent, until you send a new one."
      confirmLabel="Take it off"
      cancelLabel="Keep it"
      destructive
      loading={remove.isPending}
      onConfirm={submit}
      testID="cue-remove"
    />
  );
}
