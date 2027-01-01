import { useState } from "react";
import { View } from "react-native";

import { useNoteIncident } from "@ampm/api-client";
import { INCIDENT_TEXT_MAX, type Incident } from "@ampm/core";
import { Button, Input } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface NoteFieldProps {
  readonly projectId: string;
  readonly incident: Pick<Incident, "id">;
}

interface SendButtonProps {
  readonly isPending: boolean;
  readonly onPress: () => void;
}

const SendButton = ({ isPending, onPress }: SendButtonProps) => (
  <Button
    variant="secondary"
    size="lg"
    loading={isPending}
    onPress={onPress}
    testID="incident-note-send"
  >
    Send
  </Button>
);

/**
 * Write what is new about an incident, on the page itself (AProblems): everybody who opens it reads it among what was done.
 * Without a signal it waits on the phone like everything else of the day.
 *
 *   <NoteField projectId={projectId} incident={incident} key={incident.id} />
 */
export function NoteField({ projectId, incident }: NoteFieldProps) {
  const [words, setWords] = useState("");
  const [isMissing, setMissing] = useState(false);
  const note = useNoteIncident(projectId);
  const change = useSheetChange(() => setWords(""));
  const send = (): void => {
    const text = textOrNull(withoutNul(words));
    setMissing(text === null);
    if (text === null || note.isPending) return;
    change(note, { incidentId: incident.id, note: { text } }, () => null);
  };
  const write = (next: string): void => {
    setWords(next);
    setMissing(false);
  };
  return (
    <View className="flex-row items-start gap-2.5">
      <Input
        label="Add what’s happening"
        placeholder="Add what’s happening"
        look="search"
        size="lg"
        value={words}
        onChangeText={write}
        errorText={isMissing ? "Write something first" : undefined}
        maxLength={INCIDENT_TEXT_MAX}
        returnKeyType="send"
        onSubmitEditing={send}
        className="min-w-0 flex-1"
        testID="incident-note"
      />
      <SendButton isPending={note.isPending} onPress={send} />
    </View>
  );
}
