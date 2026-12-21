import { View } from "react-native";

import { cn, Icon, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import type { SendCheck } from "./proposal-draft";

function CheckRow({ check, isFirst }: { readonly check: SendCheck; readonly isFirst: boolean }) {
  const { label, isDone } = check;
  return (
    <Row
      gap={3}
      align="center"
      accessible
      accessibilityLabel={`${label}: ${isDone ? "done" : "not yet"}`}
      className={cn("min-h-12", !isFirst && "border-t border-subtle")}
      testID={`send-check-${check.key}`}
    >
      <View
        className={cn(
          "h-7 w-7 items-center justify-center rounded-full",
          isDone ? "on-peacock bg-surface" : "on-gold bg-surface",
        )}
      >
        <Icon name={isDone ? "check" : "clock"} size="xs" tone="primary" />
      </View>
      <Text weight="semibold" tone="primary" className="min-w-0 flex-1">
        {label}
      </Text>
    </Row>
  );
}

/** What is worth having in place before the client gets it (Admin-Proposal). None of it stops the send. */
export function ProposalSendChecks({ checks }: { readonly checks: readonly SendCheck[] }) {
  return (
    <Panel title="Before you send">
      <View>
        {checks.map((check, index) => (
          <CheckRow key={check.key} check={check} isFirst={index === 0} />
        ))}
      </View>
    </Panel>
  );
}
