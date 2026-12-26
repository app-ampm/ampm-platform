import { ConfirmSheet, Input } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";

const REASON_MAX = 1000;

/** What is asked before a step that is hard to take back, and said after it. */
export interface AskWords {
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
  /** The toast once it is done. */
  readonly done: string;
  readonly isDestructive?: boolean | undefined;
  /** The field for a reason, where the step needs one: "Why it’s cancelled". */
  readonly why?: string | undefined;
  /** The longest reason it takes, when that is less than the usual. */
  readonly maxLength?: number | undefined;
}

export interface AskWhySheetProps {
  /** What is asked; null while the sheet is closed. */
  readonly words: AskWords | null;
  readonly onClose: () => void;
  readonly isPending: boolean;
  /** The reason given, or "" where none is asked for. */
  readonly onConfirm: (reason: string) => void;
  readonly testID: string;
}

const EMPTY = { reason: "" };
const newDraft = () => EMPTY;

/**
 * Asks before a step about a wedding's money is taken, with the reason where one is kept.
 *
 *   <AskWhySheet words={words} onClose={close} isPending={cancel.isPending} onConfirm={send} testID="…" />
 */
export function AskWhySheet({ words, onClose, isPending, onConfirm, testID }: AskWhySheetProps) {
  const shown = useLast(words);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(words !== null, null, newDraft);
  const reason = textOrNull(withoutNul(draft.reason));
  const isMissing = Boolean(shown?.why) && reason === null;
  const submit = (): void => {
    if (!words || isPending) return;
    setShowErrors(isMissing);
    if (!isMissing) onConfirm(reason ?? "");
  };
  return (
    <ConfirmSheet
      open={words !== null}
      onClose={onClose}
      title={shown?.title ?? ""}
      description={shown?.description ?? ""}
      confirmLabel={shown?.confirm ?? ""}
      cancelLabel="Not now"
      destructive={shown?.isDestructive}
      loading={isPending}
      onConfirm={submit}
      testID={testID}
    >
      {shown?.why ? (
        <Input
          label={shown.why}
          required
          value={draft.reason}
          onChangeText={(text) => patch({ reason: text })}
          multiline
          maxLength={shown.maxLength ?? REASON_MAX}
          helpText="Only the team sees it"
          errorText={showErrors && isMissing ? "Say why" : undefined}
          testID={`${testID}-reason`}
        />
      ) : null}
    </ConfirmSheet>
  );
}
