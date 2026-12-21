import type { TopicPreference } from "@ampm/core";
import { Stack, Text, Toggle } from "@ampm/ui";

import { channelLabel, channelNote, MANDATORY_NOTE, topicCopy } from "./preferences.format";

interface TopicPreferencesProps {
  readonly preference: TopicPreference;
  /** While a change is on its way, no switch moves again. */
  readonly busy: boolean;
  readonly onChange: (channel: TopicPreference["channels"][number]["channel"], on: boolean) => void;
}

/**
 * One topic of "Tell me about" (Portal-Account; CP-39, D-212): its name and what it covers, then a switch
 * per channel. A mandatory topic's switches are locked on, and WhatsApp is locked off until the opt-in,
 * each saying why.
 */
export function TopicPreferences({ preference, busy, onChange }: TopicPreferencesProps) {
  const { label, description } = topicCopy(preference.topic);
  return (
    <Stack gap={1} className="border-t border-subtle pt-3" testID={`topic-${preference.topic}`}>
      <Text weight="extrabold" accessibilityRole="header">
        {label}
      </Text>
      {description ? (
        <Text tone="muted" className="text-md">
          {description}
        </Text>
      ) : null}
      {preference.mandatory ? (
        <Text weight="semibold" tone="muted" className="text-md">
          {MANDATORY_NOTE}
        </Text>
      ) : null}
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
  );
}
