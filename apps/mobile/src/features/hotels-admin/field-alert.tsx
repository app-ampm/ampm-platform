import { View } from "react-native";

import { Icon, Text, useAnnounce } from "@ampm/ui";

export interface FieldAlertProps {
  readonly text: string;
  readonly testID?: string | undefined;
}

/**
 * An error under a control that is not an Input (a chip picker, a list of rows): the line an Input
 * shows, in the alert colour behind its icon, announced when it appears or changes, as an Input's error is. A polite
 * alert: the live region speaks on Android and role alert on the web, and VoiceOver hears it through
 * `useAnnounce`, since neither speaks on iOS.
 *
 *   {errorText ? <FieldAlert text={errorText} testID="venue-setting-error" /> : null}
 */
export function FieldAlert({ text, testID }: FieldAlertProps) {
  useAnnounce(text, true);
  return (
    <View className="flex-row items-start gap-2">
      <Icon name="alert-triangle" size="sm" tone="alert" className="pt-0.5" />
      <Text
        variant="label"
        tone="alert"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className="shrink"
        testID={testID}
      >
        {text}
      </Text>
    </View>
  );
}
