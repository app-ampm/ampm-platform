import { View } from "react-native";

import type { RoleView } from "@ampm/core";
import { Section, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Fold } from "@/components/fold";
import { StatusMark } from "@/components/status-mark";

import {
  capabilityGroups,
  permissionCountLabel,
  roleSubjects,
  type CapabilityGroup,
} from "./roles.format";
import { roleRights, type RoleRight } from "./roles.matrix";

/** One thing people ask about: what the role may do with it, and how far. */
function RightRow({ right }: { readonly right: RoleRight }) {
  const { key, label, value, note, tone } = right;
  return (
    <View
      role="listitem"
      accessible
      accessibilityLabel={[`${label}: ${value}`, note].filter(Boolean).join(", ")}
      className="flex-row items-baseline gap-5 border-t border-subtle py-3"
      testID={`right-${key}`}
    >
      <Text tone="muted" className="w-32 shrink-0 text-md md:w-52">
        {label}
      </Text>
      <View className="min-w-0 flex-1">
        <StatusMark label={value} tone={tone} />
        {note ? <Text variant="bodySmall">{note}</Text> : null}
      </View>
    </View>
  );
}

/** One part of AMPM, and what the role may do with each kind of record in it. */
function RolePart({ group }: { readonly group: CapabilityGroup }) {
  return (
    <Stack gap={2}>
      <Text variant="subheading" accessibilityRole="header" aria-level={3}>
        {group.label}
      </Text>
      <FactRows
        items={roleSubjects(group).map((subject) => ({
          key: subject.key,
          label: subject.actions,
          value: subject.label,
          detail: subject.note,
        }))}
      />
    </Stack>
  );
}

/**
 * What one role can do (ARole): the ten things people ask about, read from the rights it holds, then every one of them
 * by the part of AMPM it is in, folded away as a role may hold hundreds.
 *
 *   <RoleRights role={role} />
 */
export function RoleRights({ role }: { readonly role: RoleView }) {
  const groups = capabilityGroups(role.capabilities);
  return (
    <Section title="What they can do" testID="role-rights">
      <View role="list" className="border-b border-subtle">
        {roleRights(role.capabilities).map((right) => (
          <RightRow key={right.key} right={right} />
        ))}
      </View>
      {groups.length > 0 ? (
        <Fold
          label={`One by one: ${permissionCountLabel(role.capabilities.length)}`}
          testID="role-all"
        >
          <Stack gap={8}>
            {groups.map((group) => (
              <RolePart key={group.module} group={group} />
            ))}
          </Stack>
        </Fold>
      ) : null}
    </Section>
  );
}
