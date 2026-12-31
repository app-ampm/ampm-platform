import type { ReactNode } from "react";
import { Platform, TextInput, View } from "react-native";

import { uiCopy } from "../../copy";
import { useGround } from "../../theme/ground";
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
   * `bar` (default) at the foot of a screen · `pill` under a few comments, with a named Send in outline ·
   * `paper` on a paper footer · `desk` a paper card of its own, with `tools` beside a named Send.
   */
  readonly look?: ComposerLook | undefined;
  /** What Send says: its spoken name, and its label in the `desk` and `pill` looks ("Send to Rohit"). */
  readonly sendLabel?: string | undefined;
  /** The `desk` look only: beside Send, what helps to write (saved replies). */
  readonly tools?: ReactNode;
  readonly testID?: string | undefined;
}

const CHARACTERS_A_LINE = 44;
const MOST_LINES = 5;
/** The desk's card shows two lines from the start, room to write a proper answer. */
const DESK_LINES = 2;

/** How many lines the draft needs, up to five: a web text area does not grow by itself. */
function draftLines(draft: string, look: ComposerLook): number {
  const lines = draft
    .split("\n")
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / CHARACTERS_A_LINE)), 0);
  return Math.min(Math.max(lines, look === "desk" ? DESK_LINES : 1), MOST_LINES);
}

const SEND_VARIANT = { bar: "primary", pill: "secondary", paper: "ink", desk: "ink" } as const;

/** Send: a round button; named beside the field in the `pill` look and at the end of the tools in `desk`. */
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
  const isNamed = look === "desk" || look === "pill";
  return (
    <Button
      variant={SEND_VARIANT[look]}
      size={look === "desk" ? "sm" : undefined}
      icon={look === "pill" ? undefined : "send"}
      accessibilityLabel={label}
      loading={loading}
      disabled={disabled}
      onPress={onPress}
      className={look === "pill" ? "h-13" : ""}
      testID={testID}
    >
      {isNamed ? label : undefined}
    </Button>
  );
}

/**
 * The message field and Send of a chat (CP-42 P9, TW-98): a night pill that grows to a few lines with a
 * round gold button beside it, or the team's paper card with its tools and a named Send. Send is disabled
 * while the text is blank or a send is under way.
 *
 *   <ChatComposer value={draft} onChangeText={setDraft} onSend={send} sending={isSending} maxLength={4000} />
 *   <ChatComposer look="desk" sendLabel="Send to Rohit" tools={<SavedReplies />} … />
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
  tools,
  testID = "chat-composer",
}: ChatComposerProps) {
  const ground = useGround();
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
    <View className={composerStyles({ look })} testID={testID}>
      <TextInput
        keyboardAppearance={ground === "day" ? "light" : undefined} // an iPhone's is dark, as the app is
        className={composerFieldStyles({ look })}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        placeholder={placeholder}
        accessibilityLabel={label}
        editable={!disabled}
        multiline
        {...(Platform.OS === "web" ? { rows: draftLines(value, look) } : {})}
        maxLength={maxLength}
        testID={`${testID}-field`}
      />
      {look === "desk" ? (
        <View className="flex-row items-center justify-between gap-2.5">
          {tools ?? <View />}
          {send}
        </View>
      ) : (
        send
      )}
    </View>
  );
}
