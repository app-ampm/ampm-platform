import { useMoveIncident, useNoteIncident } from "@ampm/api-client";
import { INCIDENT_TEXT_MAX, type Incident } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

/** What is written: what fixed it, something for whoever reads it, or why it goes up. */
export type WordsKind = "fixed" | "note" | "up";

export interface WordsTarget {
  readonly kind: WordsKind;
  readonly incident: Incident;
}

interface WordsLook {
  readonly title: string;
  readonly label: string;
  readonly placeholder: string;
  readonly save: string;
  readonly said: string;
  /** Under a blocked save; left out where the words may be. */
  readonly missing: string;
}

const LOOKS: Readonly<Record<WordsKind, WordsLook>> = {
  fixed: {
    title: "It’s fixed",
    label: "What fixed it",
    placeholder: "e.g. The hotel dried it and changed the cable",
    save: "It’s fixed",
    said: "It is fixed",
    missing: "Write what fixed it. A critical one isn’t done without",
  },
  note: {
    title: "Write about it",
    label: "What is new",
    placeholder: "e.g. The power is off at the stage. I checked.",
    save: "Write it down",
    said: "It is written down",
    missing: "Write something first",
  },
  up: {
    title: "Take it up to the Super Admins",
    label: "Why",
    placeholder: "e.g. The hotel doesn’t answer",
    save: "Take it up",
    said: "The Super Admins have been told",
    missing: "",
  },
};

/** Whether nothing happens without words: a critical one isn't fixed without them (AC-14.3). */
const needsWords = ({ kind, incident }: WordsTarget): boolean =>
  kind === "note" || (kind === "fixed" && incident.severity === "critical");

export interface WordsSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: WordsTarget | null;
  readonly onClose: () => void;
}

const freshWords = (_target: WordsTarget | null) => ({ text: "" });

function useWords({ projectId, target, onClose }: WordsSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, freshWords);
  const move = useMoveIncident(projectId);
  const note = useNoteIncident(projectId);
  const change = useSheetChange(onClose);
  const isPending = move.isPending || note.isPending;
  const text = textOrNull(withoutNul(draft.text));
  const isWrong = opened !== null && needsWords(opened) && text === null;
  const submit = (): void => {
    if (!opened || isPending) return;
    setShowErrors(isWrong);
    if (isWrong) return;
    const { kind, incident } = opened;
    const incidentId = incident.id;
    const said = () => ({ title: LOOKS[kind].said, tone: "success" }) as const;
    if (kind === "note") return change(note, { incidentId, note: { text: text ?? "" } }, said);
    const status = kind === "fixed" ? "resolved" : "escalated";
    change(move, { incidentId, move: { status, text, version: incident.version } }, said);
  };
  return { draft, patch, isWrong: isWrong && showErrors, isPending, submit };
}

/**
 * Write what fixed an incident, something about it, or why it goes up (TW-75, AC-14.3).
 *
 *   <WordsSheet projectId={projectId} target={{ kind: "fixed", incident }} onClose={close} />
 */
export function WordsSheet(props: WordsSheetProps) {
  const { draft, patch, isWrong, isPending, submit } = useWords(props);
  const shown = useLast(props.target);
  const look = LOOKS[shown?.kind ?? "note"];
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={look.title}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="incident-words-save">
          {look.save}
        </Button>
      }
      testID="incident-words-sheet"
    >
      <Stack gap={4}>
        <Text>{shown?.incident.title}</Text>
        <Input
          label={look.label}
          required={shown !== null && needsWords(shown)}
          multiline
          placeholder={look.placeholder}
          value={draft.text}
          onChangeText={(text) => patch({ text })}
          errorText={isWrong ? look.missing : undefined}
          maxLength={INCIDENT_TEXT_MAX}
          testID="incident-words"
        />
      </Stack>
    </Sheet>
  );
}
