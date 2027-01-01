import { Platform, TextInput, View } from "react-native";

import { uiCopy } from "../../copy";
import { Button } from "../button";
import { composerFieldStyles, composerStyles, type ComposerLook } from "./chat.styles";

export interface ChatComposerProps {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  /** Called with the text trimmed; the composer does not send an empty message. */
  readonly onSend: (text: string) => void;
  /** Told when they start to write, so the page can show the last line over a keyboard. */
  readonly onFocus?: (() => void) | undefined;
  readonly sending?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  /** The longest message the API takes; the field stops there. */
  readonly maxLength?: number | undefined;
  readonly placeholder?: string | undefined;
  /** What the field is read out as; "Message" unless the page has another field to write in. */
  readonly label?: string | undefined;
  /**
   * `bar` (default) at the foot of a screen · `pill` under a few comments and in a chat, with a
   * named Send in outline.
   */
  readonly look?: ComposerLook | undefined;
  /** What Send says: its spoken name, and its label in the `pill` look ("Send to Rohit"). */
  readonly sendLabel?: string | undefined;
  readonly testID?: string | undefined;
}

const CHARACTERS_A_LINE = 44;
const MOST_LINES = 5;

/** How many lines the draft needs, up to five: a web text area does not grow by itself. */
function draftLines(draft: string): number {
  const lines = draft
    .split("\n")
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / CHARACTERS_A_LINE)), 0);
  return Math.min(Math.max(lines, 1), MOST_LINES);
}

/** Send: a round gold button, or a named one in outline in the `pill` look. */
function SendButton({
  look,
  label,
  loading,
  disabled,
  onPress,
  testID,
}: {
  readonly look: ComposerLook;
  readonly label: string;
  readonly loading: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}) {
  const isNamed = look === "pill";
  return (
    <Button
      variant={isNamed ? "secondary" : "primary"}
      icon={isNamed ? undefined : "send"}
      accessibilityLabel={label}
      loading={loading}
      disabled={disabled}
      onPress={onPress}
      className={isNamed ? "h-13" : ""}
      testID={testID}
    >
      {isNamed ? label : undefined}
    </Button>
  );
}

/**
 * The message field and Send of a chat (CP-42 P9, TW-98): a field that grows to a few lines with Send beside it. Send
 * is disabled while the text is blank or a send is under way.
 *
 *   <ChatComposer value={draft} onChangeText={setDraft} onSend={send} sending={isSending} maxLength={4000} />
 *   <ChatComposer look="pill" sendLabel="Send to Rohit" … />
 */
export function ChatComposer({
  value,
  onChangeText,
  onSend,
  onFocus,
  sending = false,
  disabled = false,
  maxLength,
  placeholder = uiCopy.chat.message,
  label = uiCopy.chat.message,
  look = "bar",
  sendLabel = uiCopy.chat.send,
  testID = "chat-composer",
}: ChatComposerProps) {
  const text = value.trim();
  const canSend = text.length > 0 && !sending && !disabled;
  const send = (
    <SendButton
      look={look}
      label={sendLabel}
      loading={sending}
      disabled={!canSend}
      onPress={() => onSend(text)}
      testID={`${testID}-send`}
    />
  );
  return (
    <View className={composerStyles} testID={testID}>
      <TextInput
        className={composerFieldStyles({ look })}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        placeholder={placeholder}
        accessibilityLabel={label}
        editable={!disabled}
        multiline
        {...(Platform.OS === "web" ? { rows: draftLines(value) } : {})}
        maxLength={maxLength}
        testID={`${testID}-field`}
      />
      {send}
    </View>
  );
}
