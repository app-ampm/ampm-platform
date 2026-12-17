import { TextInput, View } from "react-native";
import { colors } from "@ampm/tokens";

import { uiCopy } from "../../copy";
import { useTheme } from "../../theme/theme-provider";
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

/**
 * The message field and the gold Send of a chat (CP-42 P9, TW-98): a glass pill whose field grows to
 * a few lines. Send is disabled while the text is blank or a send is under way.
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
  const { resolved } = useTheme();
  const text = value.trim();
  const canSend = text.length > 0 && !sending && !disabled;
  return (
    <View className={composerStyles} testID={testID}>
      <TextInput
        className={composerFieldStyles}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted[resolved]}
        selectionColor={colors.brand[resolved]}
        accessibilityLabel={uiCopy.chat.message}
        editable={!disabled}
        multiline
        maxLength={maxLength}
        testID={`${testID}-field`}
      />
      <Button
        size="sm"
        loading={sending}
        disabled={!canSend}
        onPress={() => onSend(text)}
        testID={`${testID}-send`}
      >
        {uiCopy.chat.send}
      </Button>
    </View>
  );
}
