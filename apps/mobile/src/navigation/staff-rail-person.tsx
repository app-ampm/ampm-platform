import { Pressable } from "react-native";

import { staffRoleNames } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Avatar, Button, cn, focusRingStyles, Row, Stack, Text } from "@ampm/ui";

import { useSignOut } from "./sign-out";

export interface StaffRailPersonProps {
  readonly me: MeResponse;
  readonly collapsed: boolean;
  /** Opens the person's own account, from their picture in the folded menu. */
  readonly onOpenAccount: () => void;
}

/** Folded: the person's picture, which opens their account, and the way out. */
function FoldedPerson({ me, onOpenAccount }: Omit<StaffRailPersonProps, "collapsed">) {
  const signOut = useSignOut();
  const { name } = me.principal;
  return (
    <Stack gap={2} align="center">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your account, ${name}`}
        onPress={onOpenAccount}
        className={cn("rounded-full border border-transparent", focusRingStyles)}
        testID="staff-rail-account"
      >
        {/* The button already says whose account it is. */}
        <Avatar
          name={name}
          size="lg"
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </Pressable>
      <Button variant="ghost" icon="log-out" accessibilityLabel="Sign out" onPress={signOut} />
    </Stack>
  );
}

/** The signed-in person at the foot of the menu, with sign-out; folded, their picture and an icon. */
export function StaffRailPerson({ me, collapsed, onOpenAccount }: StaffRailPersonProps) {
  const signOut = useSignOut();
  const { name } = me.principal;
  if (collapsed) return <FoldedPerson me={me} onOpenAccount={onOpenAccount} />;
  const roles = staffRoleNames(me)
    .map((role) => role.name)
    .join(", ");
  return (
    <Row gap={3}>
      <Avatar name={name} />
      <Stack gap={0} className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={1}>
          {name}
        </Text>
        {roles ? (
          <Text variant="bodySmall" tone="muted" numberOfLines={2} className="lg:text-sm">
            {roles}
          </Text>
        ) : null}
      </Stack>
      <Button
        variant="ghost"
        size="sm"
        icon="log-out"
        accessibilityLabel="Sign out"
        onPress={signOut}
      />
    </Row>
  );
}
