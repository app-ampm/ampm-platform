import { useEffect, useRef } from "react";
import { AppState, Linking } from "react-native";

import { Button, Card, Stack, Text } from "@ampm/ui";

import type { PushStatus } from "./push-status";
import { usePhonePush, type PhonePush } from "./use-phone-push";
import { usePushSwitch } from "./use-push-switch";

const LINE: Record<Exclude<PushStatus, "unavailable">, string> = {
  on: "On. Turn phone notifications off for any topic above, or all of them here.",
  off: "Off. Turn them on to hear from AMPM when the app is closed.",
  blocked: "Your phone is not allowing AMPM's notifications. Allow them in its settings.",
};

/** Reads the phone again when the person comes back to the app, perhaps from its settings. */
function useRefreshOnReturn(refresh: PhonePush["refresh"]): void {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void latest.current();
    });
    return () => subscription.remove();
  }, []);
}

/** The one thing to do from here: turn it on, turn it off, or open the phone's settings. */
function Action({ phone }: { readonly phone: PhonePush }) {
  const { turnOn, turnOff, isBusy } = usePushSwitch(phone);
  if (phone.status === "blocked") {
    return (
      <Button
        variant="secondary"
        size="sm"
        onPress={() => void Linking.openSettings()}
        testID="push-open-settings"
      >
        Open settings
      </Button>
    );
  }
  return phone.status === "on" ? (
    <Button variant="ghost" size="sm" loading={isBusy} onPress={turnOff} testID="push-turn-off">
      Turn off on this phone
    </Button>
  ) : (
    <Button variant="secondary" size="sm" loading={isBusy} onPress={turnOn} testID="push-turn-on">
      Turn on
    </Button>
  );
}

/**
 * Push on the phone in hand, under Notification preferences (D-246): whether it is on, and the way to
 * change it, also after Not now. The switches above it choose the topics for every phone. Nothing shows
 * on the web or while AMPM's pushes are off.
 *
 *   <PushPhoneCard />
 */
export function PushPhoneCard() {
  const phone = usePhonePush();
  useRefreshOnReturn(phone.refresh);
  if (phone.status === "unavailable") return null;
  return (
    <Card testID="push-phone-card">
      <Stack gap={3}>
        <Text variant="heading" accessibilityRole="header">
          Notifications on this phone
        </Text>
        <Text tone="muted">{LINE[phone.status]}</Text>
        <Action phone={phone} />
      </Stack>
    </Card>
  );
}
