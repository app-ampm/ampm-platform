import { View } from "react-native";

import { StatusChip, Text } from "@ampm/ui";

import type { RoleReach } from "./roles.matrix";

interface ReachProps {
  readonly reach: RoleReach;
  /** The column is what AMPM pays: seeing it at all is gold, with an open eye. */
  readonly isCost?: boolean | undefined;
}

/**
 * How far a role reaches into one thing (Admin-Roles): deep peacock for all of it, quiet for reading,
 * peacock for their own weddings, gold for what AMPM pays, and a plain "No".
 *
 *   <RoleReachChip reach={reachInto(role.capabilities, area)} isCost={area.isCost} />
 */
export function RoleReachChip({ reach, isCost = false }: ReachProps) {
  if (reach === "none") {
    return (
      <Text tone="muted" className="text-md">
        No
      </Text>
    );
  }
  if (isCost) {
    return (
      <StatusChip
        label={reach === "theirs" ? "Theirs" : "Yes"}
        tone="danger"
        icon="eye"
        size="sm"
      />
    );
  }
  if (reach === "theirs") {
    return (
      // The night's peacock, which a paper card would turn into the deep one that means "all".
      <View className="on-night min-h-6 justify-center self-start rounded-full bg-highlight px-2.5 py-0.5">
        <Text variant="caption" tone="onHighlight" className="lg:text-xs">
          Theirs
        </Text>
      </View>
    );
  }
  return (
    <StatusChip
      label={reach === "all" ? "All" : "Read"}
      tone={reach === "all" ? "success" : "info"}
      icon={null}
      size="sm"
    />
  );
}
