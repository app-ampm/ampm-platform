import { Platform } from "react-native";

/**
 * What a screen reader calls a window over the page, in a browser. A phone's `Modal` takes no name:
 * VoiceOver and TalkBack read the title inside it.
 *
 *   <Modal {...dialogName("Edit the note")}>…</Modal>
 */
export function dialogName(title: string): { readonly accessibilityLabel?: string } {
  return Platform.OS === "web" ? { accessibilityLabel: title } : {};
}
