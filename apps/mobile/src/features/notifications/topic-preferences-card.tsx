import type { TopicPreference } from "@ampm/core";
import { Card, Stack, Text, Toggle } from "@ampm/ui";

import { channelLabel, channelNote, topicCopy } from "./preferences.format";

interface TopicPreferencesCardProps {
  readonly preference: TopicPreference;
  /** While a change is on its way, no switch moves again. */
  readonly busy: boolean;
  readonly onChange: (channel: TopicPreference["channels"][number]["channel"], on: boolean) => void;
}

/**
 * One topic of the preferences (CP-39, the staff list; D-212): its name and what it covers, then a
 * switch per channel. A mandatory topic's switches are locked on, and WhatsApp is locked off until the
 * opt-in, each saying why.
 */
export function TopicPreferencesCard({ preference, busy, onChange }: TopicPreferencesCardProps) {
  const { label, description } = topicCopy(preference.topic);
  return (
    <Card testID={`topic-${preference.topic}`}>
      <Stack gap={2}>
        <Stack gap={1}>
          <Text variant="heading" accessibilityRole="header">
            {label}
          </Text>
          {description ? (
            <Text variant="bodySmall" tone="muted">
              {description}
            </Text>
          ) : null}
        </Stack>
        {preference.channels.map((state) => (
          <Toggle
            key={state.channel}
            label={channelLabel(state.channel)}
            description={channelNote(state, preference.mandatory)}
            accessibilityLabel={`${label}: ${channelLabel(state.channel)}`}
            value={state.enabled}
            disabled={state.locked || busy}
            onValueChange={(on) => onChange(state.channel, on)}
            testID={`topic-${preference.topic}-${state.channel}`}
          />
        ))}
      </Stack>
    </Card>
  );
}
