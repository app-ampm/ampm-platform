import { Platform, TextInput, View } from "react-native";

import { uiCopy } from "../../copy";
import { Button } from "../button";
import { composerFieldStyles, composerStyles } from "./chat.styles";

export interface ChatComposerProps {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  /** Called with the text trimmed; the composer does not send an empty message. */
  readonly onSend: (text: string) => void;
  readonly sending?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  /** The longest message the API takes; the field stops there. */
  readonly maxLength?: number | undefined;
  readonly placeholder?: string | undefined;
  readonly testID?: string | undefined;
}

const CHARACTERS_A_LINE = 44;
const MOST_LINES = 5;

/** How many lines the draft needs, up to five: a web text area does not grow by itself. */
function draftLines(draft: string): number {
  const lines = draft
    .split("\n")
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / CHARACTERS_A_LINE)), 0);
  return Math.min(lines, MOST_LINES);
}

/**
 * The message field and the gold Send of a chat (CP-42 P9, TW-98): a night pill that grows to a
 * few lines, and a round button beside it. Send is disabled while the text is blank or a send is under way.
 *
 *   <ChatComposer value={draft} onChangeText={setDraft} onSend={send} sending={isSending} maxLength={4000} />
 */
export function ChatComposer({
  value,
  onChangeText,
  onSend,
  sending = false,
  disabled = false,
  maxLength,
  placeholder = uiCopy.chat.message,
  testID = "chat-composer",
}: ChatComposerProps) {
  const text = value.trim();
  const canSend = text.length > 0 && !sending && !disabled;
  return (
    <View className={composerStyles} testID={testID}>
      <TextInput
        className={composerFieldStyles}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={uiCopy.chat.message}
        editable={!disabled}
        multiline
        {...(Platform.OS === "web" ? { rows: draftLines(value) } : {})}
        maxLength={maxLength}
        testID={`${testID}-field`}
      />
      <Button
        icon="send"
        accessibilityLabel={uiCopy.chat.send}
        loading={sending}
        disabled={!canSend}
        onPress={() => onSend(text)}
        testID={`${testID}-send`}
      />
    </View>
  );
}
